"""Render the island's relief, scenario details and mark. Requires NumPy, SciPy and Pillow."""
import argparse
import math
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from tempfile import gettempdir
from urllib.request import urlopen

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import splprep, splev
from scipy.ndimage import binary_fill_holes, distance_transform_edt, gaussian_filter, label

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "atlas"
WIDTH, HEIGHT = 1320, 860
ZOOM = 11
LATITUDE, LONGITUDE = 22.062, -159.537
COBALT = (36, 73, 184)
SEA = [(216, 232, 246), (203, 222, 240), (187, 211, 233),
       (179, 205, 230), (171, 199, 226), (158, 190, 220)]
LAND = [(223, 224, 226), (213, 214, 217), (198, 200, 205),
        (190, 193, 198), (182, 185, 192), (201, 203, 207), (216, 218, 223)]


def load_elevation(cache):
    """Decode Mapzen Terrarium tiles into a continuous height field in metres."""
    scale = (2 ** ZOOM) * 256
    left = round((LONGITUDE + 180) / 360 * scale - WIDTH / 2)
    top = round((1 - math.asinh(math.tan(math.radians(LATITUDE))) / math.pi) * scale / 2 - HEIGHT / 2)
    coords = [(x, y) for x in range(left // 256, (left + WIDTH - 1) // 256 + 1)
              for y in range(top // 256, (top + HEIGHT - 1) // 256 + 1)]
    cache.mkdir(parents=True, exist_ok=True)

    def tile(coord):
        x, y = coord
        dest = cache / f"{ZOOM}-{x}-{y}.png"
        if dest.exists():
            data = dest.read_bytes()
        else:
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
            with urlopen(url, timeout=25) as response:
                data = response.read()
        with Image.open(BytesIO(data)) as raster:
            pixels = raster.convert("RGB")
        if not dest.exists():
            dest.write_bytes(data)
        return pixels, (x * 256 - left, y * 256 - top)

    mosaic = Image.new("RGB", (WIDTH, HEIGHT))
    with ThreadPoolExecutor(max_workers=6) as pool:
        for pixels, position in pool.map(tile, coords):
            mosaic.paste(pixels, position)
    red, green, blue = np.asarray(mosaic, dtype=np.float64).transpose(2, 0, 1)
    return red * 256 + green + blue / 256 - 32768


def ramp(values, stops, colors):
    return np.stack([np.interp(values, stops, channel) for channel in zip(*colors)], axis=-1)


def mix(image, color, amount):
    weight = amount[:, :, None]
    return image * (1 - weight) + np.asarray(color) * weight


def contours(elevation, interval, slope, width):
    distance = abs((elevation / interval + .5) % 1 - .5) * interval
    return np.clip(1 - distance / np.maximum(slope * width, 1.4), 0, 1)


def render_plate(elevation):
    regions, _ = label(binary_fill_holes(elevation > 0))
    island = regions == (np.bincount(regions.ravel())[1:].argmax() + 1)
    coast = distance_transform_edt(~island)
    inland = distance_transform_edt(island)
    surface = gaussian_filter(np.maximum(elevation, 0), 1)
    dy, dx = np.gradient(surface)
    slope = np.hypot(dx, dy)
    light = np.clip((dx * .75 + dy * .66) / 24, -1, 1)

    land = ramp(elevation, [0, 45, 180, 420, 700, 1050, 1500], LAND)
    land *= (1 + .32 * light[:, :, None])
    ink = contours(surface, 48, slope, .90) * .35 + contours(surface, 240, slope, 1.35) * .25
    land = mix(land, (68, 73, 84), ink)
    land = mix(land, (81, 98, 120), np.clip(1 - abs(inland - 1.1) / 2.4, 0, 1))

    sea = ramp(coast, [0, 18, 52, 110, 200, 440], SEA)
    offshore = gaussian_filter(coast, 4)
    for ring in [5, 12, 23, 36, 52, 71, 94, 121, 153, 191, 236, 289, 351]:
        line = np.clip(1 - abs(offshore - ring) / 1.1, 0, 1)
        sea = mix(sea, (94, 133, 172), line * (.53 if ring < 62 else .34))

    plate = np.where(island[:, :, None], land, sea)
    y, x = np.indices((HEIGHT, WIDTH))
    grid = ((x + 5) % 134 == 0) | ((y + 17) % 134 == 0)
    plate[grid] = plate[grid] * .85 + np.array([86, 115, 147]) * .15
    grain = np.random.default_rng(1862).normal(0, 1.25, (HEIGHT, WIDTH, 1))
    image = Image.fromarray(np.uint8(np.clip(plate + grain, 0, 255)))
    drawing = ImageDraw.Draw(image)
    for x in range(129, WIDTH, 134):
        for y in range(117, HEIGHT, 134):
            if not island[y, x]:
                drawing.line((x - 4, y, x + 4, y), fill=(123, 154, 185))
                drawing.line((x, y - 4, x, y + 4), fill=(123, 154, 185))
    return image


def render_mark():
    rings = [
        [(18,165),(28,138),(61,121),(93,80),(131,49),(151,40),(178,41),(209,65),
         (228,101),(239,140),(226,169),(194,192),(138,205),(81,213),(37,205)],
        [(54,169),(60,151),(87,137),(109,106),(137,82),(161,69),(182,84),(200,106),
         (208,135),(195,154),(163,172),(117,182),(76,187)],
        [(96,152),(116,132),(132,112),(151,100),(167,103),(179,122),(170,137),(145,151),(117,161)]
    ]
    image = Image.new("RGBA", (256, 256))
    draw = ImageDraw.Draw(image)
    for points in rings:
        spline, _ = splprep(np.asarray(points + [points[0]]).T, s=0, per=True)
        path = np.array(splev(np.linspace(0, 1, 260), spline)).T
        draw.line([tuple(point) for point in path], fill=(*COBALT, 255), width=11, joint="curve")
    image.resize((96, 96), Image.Resampling.LANCZOS).save(OUTPUT / "island-mark.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, default=Path(gettempdir()) / "island-terrain")
    OUTPUT.mkdir(exist_ok=True)
    plate = render_plate(load_elevation(parser.parse_args().cache_dir))
    plate.save(OUTPUT / "island-relief.webp", quality=88, method=6)
    # An upland valley, a steep exposed ridge and the windward coast.
    details = {"classic": (401, 295, 721, 460), "scarce": (318, 353, 638, 518),
               "monsoon": (805, 362, 1125, 527)}
    for name, bounds in details.items():
        plate.crop(bounds).save(OUTPUT / f"{name}.webp", quality=84, method=6)
    render_mark()
