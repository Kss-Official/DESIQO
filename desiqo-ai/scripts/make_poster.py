from PIL import Image, ImageDraw, ImageFont, ImageOps

img = ImageOps.fit(Image.open("background.png").convert("RGB"), (1080, 1080))
draw = ImageDraw.Draw(img)
draw.rectangle((0, 760, 1080, 1080), fill=(20, 20, 40))

def write(text, y, size):
    font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", size)
    while draw.textlength(text, font=font) > 1000:
        size -= 2
        font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", size)
    draw.text((540, y), text, font=font, fill="white", anchor="mm")

write("Celebrating Christmas Together", 850, 64)
write("Wishing everyone a peaceful and reflective Christmas day.", 940, 36)
write("Kalpanaaa Software Solutions", 1030, 28)
img.save("poster.png")
print("Saved poster.png")