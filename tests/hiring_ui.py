import json, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
calls = []
JOB = {"id": "J1", "title": "Driver needed", "description": "Drive our van around Abuja", "city": "Abuja", "state": "FCT", "type": "full-time", "pay": "N120k", "status": "open", "company_name": "Bello HR", "company_verified": False, "poster": "person", "page": "/u/bello", "created": "2026-12-17T10:00:00+00:00"}
st = {"mine": False, "has_cv": False, "applied": False, "apps": [
    {"id": "a1", "message": "I can start Monday", "status": "new", "created": "2026-12-18T08:00:00+00:00", "applicant": {"username": "wale", "full_name": "Wale Ade", "headline": "Driver", "skills": "Driving", "location": "Abuja", "phone": "08011112222", "email": "w@x.com", "photo": None, "bio": "", "cv": {"experience": [{"role": "Driver", "company": "X", "period": "2020", "details": "Vans"}], "education": []}}},
    {"id": "a2", "message": "", "status": "shortlisted", "created": "2026-12-18T08:01:00+00:00", "applicant": {"username": "ola", "full_name": "Ola Bay", "headline": "Cleaner", "skills": "", "location": "", "photo": None, "bio": "", "cv": {"experience": [], "education": []}}}]}
def route(r):
    q = r.request; P = urlparse(q.url).path
    if q.method == "OPTIONS": return r.fulfill(status=204, headers=H)
    calls.append((q.method, P, q.post_data))
    def out(b, s=200): r.fulfill(status=s, headers=H, content_type="application/json", body=json.dumps(b))
    if P == "/jobs": return out([JOB])
    if P == "/jobs/J1": return out({**JOB, "mine": st["mine"], "applied": st["applied"], "has_cv": st["has_cv"]})
    if P == "/jobs/J1/apply": st["applied"] = True; return out({"ok": True})
    if P == "/jobs/J1/applications": return out(st["apps"])
    if P == "/applications/a1/hire": st["apps"][0]["status"] = "hired"; return out({"invited": False})
    if P == "/applications/a2/status": st["apps"][1]["status"] = "rejected"; return out({"ok": True})
    if P == "/me/jobs" and q.method == "GET": return out([{**JOB, "applicants": 2, "new": 1}])
    if P == "/me/jobs": return out({"id": "J2"})
    if P == "/businesses/mine": return out([{"slug": "mama", "name": "Mama Foods"}])
    out([] if P.endswith("s") else {"ok": True})
def ck(n, c):
    print(("PASS " if c else "FAIL ") + n); c or sys.exit(1)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 900}).new_page(); pg.route("http://localhost:8000/**", route)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept())
    pg.goto("http://localhost:3100/jobs"); pg.wait_for_selector(".fcard, .cvc.business")
    ck("list: card with company, pay, and a Post a job button", pg.get_by_text("Bello HR").count() == 1 and pg.get_by_text("N120k").count() == 1 and pg.get_by_role("link", name="Post a job").count() == 1)
    pg.goto("http://localhost:3100/jobs/J1"); pg.wait_for_selector("text=About the job")
    ck("detail links to the poster page", pg.get_by_role("link", name="Bello HR").get_attribute("href") == "/u/bello")
    ck("signed out: log in to apply", pg.get_by_role("link", name="Log in to apply").count() == 1)
    pg.evaluate("localStorage.setItem('token','t')"); pg.reload(); pg.wait_for_selector("text=Apply for this job")
    ck("no CV: warned and offered the CV builder", pg.get_by_text("You have no CV yet").count() == 1)
    pg.get_by_role("button", name="Send application").click(); pg.wait_for_selector("text=Your application was sent")
    ck("apply sent", any(c[1] == "/jobs/J1/apply" for c in calls))
    pg.reload(); pg.wait_for_selector("text=Your application was sent")
    ck("applied state survives reload", pg.get_by_text("Apply for this job").count() == 0)
    pg.goto("http://localhost:3100/jobs/new"); pg.wait_for_selector("text=Post as")
    pg.get_by_label("Job title").fill("Shop assistant"); pg.get_by_label("What is the work, and what do you need?").fill("Serve customers in our shop"); pg.get_by_label("Post as").select_option("mama"); pg.get_by_label("City").select_option("Abuja|FCT")
    pg.get_by_role("button", name="Post job").click(); pg.wait_for_url("**/jobs/mine")
    body = json.loads([c for c in calls if c[0] == "POST" and c[1] == "/me/jobs"][-1][2])
    ck("job posted as the business with a city", body["business"] == "mama" and body["city"] == "Abuja" and body["title"] == "Shop assistant")
    pg.wait_for_selector("text=Jobs I posted"); ck("my jobs shows applicants and new count", pg.get_by_text("1 new").count() == 1)
    pg.get_by_role("link", name="See applicants").click(); pg.wait_for_selector("text=Wale Ade")
    ck("applicant sees CV and message", pg.get_by_text("I can start Monday").count() == 1 and pg.get_by_text("Vans").count() == 1)
    ck("filters show counts", pg.get_by_role("tab", name="Shortlisted (1)").count() == 1 and pg.get_by_role("tab", name="New (1)").count() == 1)
    pg.get_by_role("tab", name="Shortlisted (1)").click(); ck("filter works", pg.get_by_text("Wale Ade").count() == 0 and pg.get_by_text("Ola Bay").count() == 1)
    pg.get_by_role("tab", name="All (2)").click(); pg.get_by_role("button", name="Choose this person").first.click(); pg.wait_for_selector("text=Marked as hired")
    ck("choose calls hire", any(c[1] == "/applications/a1/hire" for c in calls))
    ck("no page errors", not errs)
    b.close()
