"""Extract the supplied CSGT PDF into a transactional PostgreSQL import."""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

import fitz

pdf = Path(sys.argv[1])
doc = fitz.open(pdf)
is_car = sys.argv[2:] == ["b-c-d"]
size = 600 if is_car else 250
critical_count = 60 if is_car else 20
# Phụ lục 2 of CV 2262 confirms 30; the full published transcription is
# recorded in ddraw2507/hoc-luat-lai-xe tools/data/critical.json.
car_critical = {
    19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 35, 47, 48, 52, 53,
    55, 58, 63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 85, 86, 87, 88, 89,
    90, 91, 92, 93, 97, 98, 102, 117, 163, 165, 167, 197, 198, 206, 215,
    226, 234, 245, 246, 252, 253, 254, 255, 260,
}
group = "b-c-d" if is_car else "a-a1"
licenses = ("B", "C", "D") if is_car else ("A", "A1")
version = f"csgt-{group}-2025-" + hashlib.sha256(pdf.read_bytes()).hexdigest()[:12]
questions = []
current = None
for page in list(doc)[3 if is_car else 2:]:
    rules = []
    for drawing in page.get_drawings():
        for item in drawing["items"]:
            if item[0] == "l" and abs(item[1].y - item[2].y) < .2:
                rules.append(fitz.Rect(item[1], item[2]).normalize())
            elif item[0] == "re" and item[1].height < 2:
                rules.append(item[1])
    events = [(image["bbox"][1], "image", fitz.Rect(image["bbox"]))
              for image in page.get_image_info()]
    for block in page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for line in block["lines"]:
            text = "".join(span["text"] for span in line["spans"])
            if is_car and re.match(r"^\s*1\. Biển 1\.\s{5,}2\. Biển 2\.\s{5,}3\. Cả hai biển\.", text):
                chars = [char for b in page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES,
                         clip=fitz.Rect(line["bbox"]) + (-1,-1,1,1))["blocks"]
                         if "lines" in b for l in b["lines"] for s in l["spans"] for char in s["chars"]]
                raw = "".join(char["c"] for char in chars)
                for option in re.finditer(r"[1-3]\. .+?(?=\s{5,}[2-3]\.|\s*$)", raw):
                    segment = chars[option.start():option.end()]
                    span = {"text":option[0], "origin":segment[0]["origin"],
                            "bbox":segment[-1]["bbox"], "flags":0, "color":0}
                    events.append((line["bbox"][1], "text", {"spans":[span]}))
                continue
            events.append((line["bbox"][1], "text", line))
    for _, kind, data in sorted(events, key=lambda item: item[0]):
        if kind == "image":
            if current:
                current["images"].append((page.number, data))
            continue
        spans = data["spans"]
        text = "".join(span["text"] for span in spans).strip()
        heading = re.match(r"^(?:1\.\s*)?Câu\s+(\d+)\s*[.:]\s*(.*)", text)
        if heading:
            current = {"number": int(heading[1]), "prompt": [heading[2]], "choices": [], "images": [], "colors": set()}
            questions.append(current)
        elif not current or not text or re.fullmatch(r"[\d\s]+", text) or text.startswith("CHƯƠNG") or all(s["flags"] & 16 for s in spans) and current["choices"] and text.isupper():
            continue
        else:
            choice = re.match(r"^([1-4])\.\s*(.*)", text)
            if choice:
                if int(choice[1]) != len(current["choices"]) + 1:
                    raise ValueError((current["number"], text))
                current["choices"].append([[], 0])
                text = choice[2]
            if current["choices"]:
                lines, score = current["choices"][-1]
                lines.append(text)
                for span in spans:
                    x0, y = span["origin"]
                    x1 = span["bbox"][2]
                    score += sum(max(0, min(x1, r.x1)-max(x0, r.x0))
                                 for r in rules if -.2 <= r.y0-y <= 3)
                current["choices"][-1][1] = score
            else:
                current["prompt"].append(text)
        if heading or not current["choices"]:
            current["colors"].update(span["color"] for span in spans)
    fitz.TOOLS.store_shrink(100)

assert [q["number"] for q in questions] == list(range(1, size + 1)), [q["number"] for q in questions]
assert is_car or sum(0xff0000 in q["colors"] for q in questions) == critical_count, {
    hex(color): sum(color in q["colors"] for q in questions)
    for color in set.union(*(q["colors"] for q in questions))
}


def quote(text):
    return "'" + text.replace("'", "''") + "'"


topics = [(100, "Quy định chung và quy tắc giao thông đường bộ"),
          (110, "Văn hóa giao thông, đạo đức, phòng cháy và cứu nạn"),
          (125, "Kỹ thuật lái xe"), (215, "Báo hiệu đường bộ"),
          (250, "Sa hình và xử lý tình huống")]
if is_car:
    topics = list(zip((180, 205, 263, 300, 485, 600),
                      (topics[0][1], topics[1][1], topics[2][1], "Cấu tạo và sửa chữa", topics[3][1], topics[4][1])))
image_count = 0
invalid = []
print("BEGIN;")
print("SET LOCAL standard_conforming_strings = on;")
print(f"INSERT INTO question_banks (version,source_url) VALUES ({quote(version)},"
      f"'urn:vst:source:csgt-2025-{size}-cau-{group}') ON CONFLICT DO NOTHING;")
for q in questions:
    number = q["number"]
    scores = [round(c[1]) for c in q["choices"]]
    if not (2 <= len(scores) <= 4 and max(scores) >= 10 and scores.count(max(scores)) == 1):
        invalid.append((number, scores, q["choices"]))
        continue
    pictures = q["images"]
    if not is_car and number == 201:
        # The PDF includes an unrelated second set of signs below the choices.
        pictures = pictures[:1]
    if not is_car:
        assert bool(pictures) == (number in (29, 30) or number >= 126), number
    image = "NULL"
    if pictures:
        image_count += 1
        page_number, clip = pictures[0]
        for other_page, box in pictures[1:]:
            assert other_page == page_number, number
            clip |= box
        if not is_car and number == 153:
            # The numbered labels are PDF text under the two embedded images.
            clip.y1 += 16
        png = doc[page_number].get_pixmap(matrix=fitz.Matrix(1.4, 1.4), clip=clip).tobytes("png")
        fitz.TOOLS.store_shrink(100)
        image = quote("data:image/png;base64," + base64.b64encode(png).decode("ascii"))
    prompt = " ".join(q["prompt"]).strip()
    choices = [" ".join(c[0]).strip() for c in q["choices"]]
    assert prompt and all(choices), number
    topic = next(label for end, label in topics if number <= end)
    row = "(" + ",".join([quote(version), str(number), quote(prompt),
                quote(json.dumps(choices, ensure_ascii=False)), str(scores.index(max(scores))),
                str(number in car_critical if is_car else 0xff0000 in q["colors"]).lower(), image, quote(topic)]) + ")"
    print("INSERT INTO questions (bank_version,number,prompt,choices,correct_index,critical,image_url,topic)"
          f" VALUES {row} ON CONFLICT DO NOTHING;")
assert not invalid, invalid
license_values = ",".join(f"({quote(license)})" for license in licenses)
license_list = ",".join(map(quote, licenses))
print("INSERT INTO question_licenses (bank_version,number,license)"
      " SELECT bank_version, number, license FROM questions"
      f" CROSS JOIN (VALUES {license_values}) AS h(license)"
      f" WHERE bank_version={quote(version)} ON CONFLICT DO NOTHING;")
print(f"""DO $$
BEGIN
    IF (SELECT count(*) FROM questions WHERE bank_version={quote(version)}) <> {size}
       OR (SELECT count(*) FROM questions WHERE bank_version={quote(version)} AND critical) <> {critical_count}
       OR (SELECT count(*) FROM questions WHERE bank_version={quote(version)} AND image_url IS NOT NULL) <> {image_count}
       OR (SELECT count(*) FROM question_licenses WHERE bank_version={quote(version)} AND license IN ({license_list})) <> {size * len(licenses)}
    THEN RAISE EXCEPTION 'Unexpected import totals'; END IF;
END $$;
COMMIT;""")
print(f"""SELECT current_database(), bank_version, count(*) AS questions,
    count(*) FILTER (WHERE critical) AS critical,
    count(image_url) AS images FROM questions
    WHERE bank_version={quote(version)} GROUP BY bank_version;
SELECT license, count(*) FROM question_licenses WHERE bank_version={quote(version)}
    GROUP BY license ORDER BY license;""")
