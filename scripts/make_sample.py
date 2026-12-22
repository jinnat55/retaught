"""Builds our own original sample course (PowerPoint) and made-up completion records. No real people."""
import csv, random, datetime as dt
from pptx import Presentation

SLIDES = [
 ("Paediatric first aid: before you help", ["Check that the area is safe before you approach.", "Stay calm and tell the child who you are.", "Send another adult to call the emergency number."]),
 ("Recognising choking", ["A child who is choking may clutch the throat.", "Watch for silent coughing, noisy breathing or a change in skin colour."]),
 ("Mild choking", ["Encourage a child who can cough loudly to keep coughing.", "Do not give abdominal thrusts while a choking child can still cough forcefully."]),
 ("Severe choking: conscious child", ["Kneel or stand behind the child.", "Place your fist just above the navel and give abdominal thrusts until the object comes out.", "Keep going while the child is awake."]),
 ("Choking: infants under 1 year", ["Give 5 back blows and 5 chest thrusts.", "Never use abdominal thrusts on an infant."]),
 ("If the child becomes unresponsive", ["Lower the child to the floor and start CPR.", "Call the emergency number if this has not been done."]),
 ("Burns", ["Cool a burn under cool running water for 20 minutes.", "Do not put butter or creams on a burn."]),
 ("After any incident", ["Tell the parent or carer what happened.", "Write the incident record the same day."]),
]
prs = Presentation()
for title, lines in SLIDES:
    s = prs.slides.add_slide(prs.slide_layouts[1])
    s.shapes.title.text = title
    s.placeholders[1].text_frame.text = "\n".join(lines)
prs.save("public/sample/paediatric-first-aid-v3.pptx")

for slide in prs.slides:
    if slide.shapes.title.text == "Severe choking: conscious child":
        slide.placeholders[1].text_frame.text = "\n".join(["Give 5 back blows, then 5 abdominal thrusts, and repeat.", "Keep going until the object comes out or the child becomes unresponsive."])
prs.save("public/sample/paediatric-first-aid-v4.pptx")

random.seed(7)
first = "Amara Ben Carla Diego Elif Farid Grace Hana Ivo Jun Keira Liam Mei Noor Omar Priya Quinn Rosa Sami Tara Uche Vera Wen Yara Zane Ada Bruno Chloe Dario Emre".split()
last = "Abbott Baptiste Castro Duarte Eriksen Fofana Gill Haddad Ito Jansen Kowalski Lindqvist Moreau Nakamura Okafor Petrov Quiroga Rahimi Silva Tanaka Ueda Varga Walsh Xu Young Zhou".split()
names = random.sample([f"{a} {b}" for a in first for b in last], 240)
def day(a, b): return a + dt.timedelta(days=random.randint(0, (b - a).days))
rows = []
for i, n in enumerate(names):
    r = random.random()
    if r < 0.52:   v, d = "3", day(dt.date(2024,1,8), dt.date(2025,10,21))   # true when taught
    elif r < 0.68: v, d = "3", day(dt.date(2025,10,22), dt.date(2026,3,1))   # outdated on the day
    else:          v, d = "4", day(dt.date(2026,3,2), dt.date(2026,12,18))   # fixed course
    rows.append([n, "paediatric-first-aid", v, d.isoformat()])
with open("public/sample/completions.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["learner_id","course_id","version","completed_at"]); w.writerows(rows)
print(len(rows), {k: sum(1 for r in rows if r[2]==k) for k in "34"})
