import io
import json
import os
import pathlib
import sys
import time

from google import genai
from google.genai import types
from gradio_client import Client
from PIL import Image

BASE_DIR = pathlib.Path(__file__).resolve().parent


def load_prompt(event: str) -> tuple[pathlib.Path, str]:
    job_dir = BASE_DIR / "jobs" / event
    job_path = job_dir / "job.json"
    if not job_path.is_file():
        sys.exit(f"Missing job file: {job_path}")
    data = json.loads(job_path.read_text(encoding="utf-8"))
    prompt = data.get("image_prompt") or (data.get("design_brief") or {}).get("image_prompt")
    if not isinstance(prompt, str) or not prompt.strip():
        sys.exit(f"Missing or empty 'image_prompt' in {job_path}")
    return job_dir, prompt.strip()


def try_gemini(prompt: str, out_path: pathlib.Path) -> dict:
    model_id = os.environ.get("GEMINI_IMAGE_MODEL") or "gemini-3.1-flash-image"
    start = time.perf_counter()
    try:
        client = genai.Client()
        response = client.models.generate_content(
            model=model_id,
            contents=prompt,
            config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
        )
        image_bytes = None
        for part in getattr(response, "parts", None) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                image_bytes = inline.data
                break
        if not image_bytes:
            raise RuntimeError("No image bytes returned in Gemini response.")
        with Image.open(io.BytesIO(image_bytes)) as img:
            img.save(out_path, format="PNG")
        elapsed = round(time.perf_counter() - start, 2)
        return {
            "route": "gemini",
            "model": model_id,
            "success": True,
            "seconds": elapsed,
            "error": None,
            "file": str(out_path.relative_to(BASE_DIR)),
        }
    except Exception as exc:
        elapsed = round(time.perf_counter() - start, 2)
        return {
            "route": "gemini",
            "model": model_id,
            "success": False,
            "seconds": elapsed,
            "error": str(exc),
            "file": None,
        }


def try_flux(prompt: str, out_path: pathlib.Path) -> dict:
    space_id = "black-forest-labs/FLUX.1-schnell"
    start = time.perf_counter()
    try:
        hf_token = os.environ.get("HF_TOKEN") or None
        client = Client(space_id, token=hf_token)
        result = client.predict(
            prompt=prompt,
            width=1024,
            height=1024,
            api_name="/infer",
        )
        image_info = result[0] if isinstance(result, (tuple, list)) else result
        local_path = image_info.get("path") if isinstance(image_info, dict) else image_info
        if not local_path or not pathlib.Path(local_path).is_file():
            raise RuntimeError(f"Unexpected FLUX output: {result!r}")
        with Image.open(local_path) as img:
            img.save(out_path, format="PNG")
        elapsed = round(time.perf_counter() - start, 2)
        return {
            "route": "flux",
            "model": space_id,
            "success": True,
            "seconds": elapsed,
            "error": None,
            "file": str(out_path.relative_to(BASE_DIR)),
        }
    except Exception as exc:
        elapsed = round(time.perf_counter() - start, 2)
        return {
            "route": "flux",
            "model": space_id,
            "success": False,
            "seconds": elapsed,
            "error": str(exc),
            "file": None,
        }


def print_table(results: list[dict]) -> None:
    headers = ("route", "result", "seconds", "file saved")
    rows = [
        (
            r["route"],
            "OK" if r["success"] else "FAIL",
            f"{r['seconds']:.2f}",
            r["file"] or "-",
        )
        for r in results
    ]
    widths = [
        max(len(headers[i]), *(len(row[i]) for row in rows))
        for i in range(len(headers))
    ]
    fmt = " | ".join(f"{{:<{w}}}" for w in widths)
    print(fmt.format(*headers))
    print("-+-".join("-" * w for w in widths))
    for row in rows:
        print(fmt.format(*row))


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("Usage: python generate_images.py <event>")
    event = sys.argv[1]
    job_dir, prompt = load_prompt(event)
    images_dir = job_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    results: list[dict] = []

    gemini_out = images_dir / "gemini_api.png"
    if gemini_out.exists():
        print(f"Skipping gemini: {gemini_out.relative_to(BASE_DIR)} already exists.")
        results.append({
            "route": "gemini",
            "model": os.environ.get("GEMINI_IMAGE_MODEL") or "gemini-3.1-flash-image",
            "success": False,
            "seconds": 0.0,
            "error": f"Skipped: {gemini_out.name} already exists",
            "file": None,
        })
    else:
        results.append(try_gemini(prompt, gemini_out))

    flux_out = images_dir / "flux_api.png"
    if flux_out.exists():
        print(f"Skipping flux: {flux_out.relative_to(BASE_DIR)} already exists.")
        results.append({
            "route": "flux",
            "model": "black-forest-labs/FLUX.1-schnell",
            "success": False,
            "seconds": 0.0,
            "error": f"Skipped: {flux_out.name} already exists",
            "file": None,
        })
    else:
        results.append(try_flux(prompt, flux_out))

    tests_path = job_dir / "image_tests.json"
    tests_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

    print()
    print_table(results)
    for r in results:
        if r["error"]:
            print(f"\n[{r['route']} error] {r['error']}")


if __name__ == "__main__":
    main()

