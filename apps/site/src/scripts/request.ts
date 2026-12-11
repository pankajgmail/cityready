// Progressive enhancement for /request/: POST JSON to the same-origin API.
const form = document.getElementById("request-form") as HTMLFormElement | null;
if (form) {
  const status = document.getElementById("request-status")!;
  const btn = document.getElementById("request-submit") as HTMLButtonElement;
  const placeErr = document.getElementById("place-err")!;
  const place = form.elements.namedItem("place") as HTMLInputElement;
  const MAIL = "hello@cityready.life";

  const show = (kind: "ok" | "err", msg: string) => {
    status.className = `status show ${kind}`;
    status.textContent = msg;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    placeErr.textContent = "";
    status.className = "status";
    const data = new FormData(form);
    const body: Record<string, string> = {
      place: String(data.get("place") ?? "").trim(),
      country: String(data.get("country") ?? "US"),
    };
    const email = String(data.get("email") ?? "").trim();
    const note = String(data.get("note") ?? "").trim();
    if (email) body.email = email;
    if (note) body.note = note;

    if (!body.place) {
      placeErr.textContent = "Please tell us your county or city.";
      place.setAttribute("aria-invalid", "true");
      place.focus();
      return;
    }
    place.removeAttribute("aria-invalid");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      show("err", "That email address doesn't look right. You can also leave it blank.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Sending…";
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(form.dataset.endpoint!, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (res.ok) {
        form.reset();
        show("ok", "Thank you! We got your request. We use these to decide which places to add next.");
      } else if (res.status === 400 || res.status === 429) {
        let msg = "";
        try { msg = (await res.json()).message; } catch { /* ignore */ }
        show("err", msg || (res.status === 429 ? "Thanks! We've already received your requests today." : "Please check the form and try again."));
      } else {
        show("err", `We couldn't send that right now. Please try again later, or email ${MAIL}.`);
      }
    } catch {
      show("err", `We couldn't reach the server. Please check your connection and try again, or email ${MAIL}.`);
    } finally {
      btn.disabled = false;
      btn.textContent = "Send request";
    }
  });
}
