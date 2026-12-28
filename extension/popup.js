const message = document.querySelector("#message");
const go = document.querySelector("#go");
const clear = document.querySelector("#clear");
const show = (text) => (message.textContent = text);
const site = "__PORTAL_ORIGIN__";
async function reset() {
  await chrome.storage.session.remove(["packet", "review"]);
  clear.hidden = true;
  document.querySelector("#send").hidden = true;
  go.hidden = true;
}
clear.onclick = async () => {
  await reset();
  show("Application cleared.");
};
async function main() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true });
  if (!tab?.url) return show("Open your resume studio or a supported employer page.");
  const active = new URL(tab.url);
  let { packet } = await chrome.storage.session.get("packet");
  if (active.origin === site && active.pathname === "/studio") {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.querySelector("#application-packet")?.value,
    });
    if (!result) {
      await reset();
      return show("Select Auto-apply in the resume studio and prepare this application first.");
    }
    packet = JSON.parse(result);
    if (packet.expires > Date.now()) await chrome.storage.session.set({ packet });
  }
  if (!packet || packet.expires <= Date.now()) {
    await reset();
    return show("Prepare a new application and click this extension in your resume studio first.");
  }
  clear.hidden = false;
  const role = packet.title + " at " + packet.company;
  if (active.origin === site)
    return show(
      "Loaded " + role + ". Open the posting, then click this extension again to review and fill.",
    );
  const dest = new URL(packet.url);
  const target = dest.href;
  const at = active.href;
  if (
    dest.protocol !== "https:" ||
    !(at === target || (!dest.search && !dest.hash && at === target.replace(/\/$/, "") + "/apply"))
  )
    return show(
      "This page does not match " +
        role +
        ". Return to the original job link, or fill this page manually.",
    );
  const { review, attempts = {} } = await chrome.storage.session.get(["review", "attempts"]);
  if (attempts[target]) {
    await reset();
    return show(
      "Submission already requested for " +
        role +
        " in this browser session. Check the employer’s confirmation before trying again.",
    );
  }
  if (review?.url === at && review.tab === tab.id && review.expires === packet.expires) {
    return reviewForm(tab.id, review, packet, target, role);
  }
  show(
    role +
      " · Fill contact details and attach your PDF on " +
      dest.hostname +
      "? The employer may receive changes immediately. Review all fields before submitting.",
  );
  go.hidden = false;
  go.onclick = async () => {
    go.hidden = true;
    try {
      const [{ result, documentId }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: fillForm,
        args: [packet, at],
      });
      if (result?.count && documentId) {
        await chrome.storage.session.set({
          review: { tab: tab.id, url: at, expires: packet.expires, documentId },
        });
        return show(
          "Filled " +
            result.count +
            " fields. Check answers and attachments on the page, then reopen this extension for final review. Nothing submitted.",
        );
      }
      await reset();
      show(result || "No supported fields were found. Complete the form manually.");
    } catch {
      show("Couldn’t fill the form. Review the employer page manually.");
    }
  };
}
function fillForm(packet, expected) {
  if (location.href !== expected || Date.now() > packet.expires)
    return "The page or application changed. Prepare again.";
  const parts = packet.name.trim().split(/\s+/);
  const links = packet.link
    .split(/\s*\|\s*/)
    .filter(Boolean)
    .map((s) => (/^https?:\/\//i.test(s) ? s : "https://" + s));
  const linkedin = links.find((s) => /^https?:\/\/(?:\w+\.)?linkedin\.com\/in\//i.test(s)) || "";
  const values = {
    name: packet.name,
    fullname: packet.name,
    firstname: parts[0],
    givenname: parts[0],
    lastname: parts.slice(1).join(" "),
    familyname: parts.slice(1).join(" "),
    email: packet.email,
    emailaddress: packet.email,
    phone: packet.phone,
    phonenumber: packet.phone,
    mobile: packet.phone,
    tel: packet.phone,
    location: packet.location,
    linkedin,
    linkedinprofile: linkedin,
    website: links.find((s) => s !== linkedin) || linkedin,
  };
  let count = 0;
  for (const field of document.querySelectorAll("input")) {
    if (
      field.value ||
      field.disabled ||
      field.readOnly ||
      !field.getClientRects().length ||
      getComputedStyle(field).visibility !== "visible"
    )
      continue;
    const labels = [
      field.autocomplete,
      field.name,
      field.id,
      field.getAttribute("aria-label"),
      field.labels?.[0]?.textContent,
    ]
      .filter(Boolean)
      .map((x) => x.toLowerCase().replace(/[^a-z]/g, ""));
    if (
      field.type === "file" &&
      labels.some((l) => ["resume", "cv", "uploadresume", "attachresume", "resumecv"].includes(l))
    ) {
      if (field.accept && !/pdf/i.test(field.accept)) continue;
      const bytes = Uint8Array.from(atob(packet.pdf.split(",")[1]), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], "Resume.pdf", { type: "application/pdf" }));
      field.files = transfer.files;
      globalThis.fintechResume = field.files[0];
    } else {
      if (!["text", "email", "tel", "url"].includes(field.type)) continue;
      const key = labels.find((x) => Object.hasOwn(values, x) && values[x]);
      if (!key) continue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
        field,
        values[key],
      );
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    count++;
  }
  return count ? { count } : "";
}

async function reviewForm(tabId, review, packet, target, role) {
  const send = document.querySelector("#send");
  const run = async (snapshot) => {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId, documentIds: [review.documentId] },
      func: checkForm,
      args: [review.url, packet.expires, packet.email, snapshot],
    });
    return result;
  };
  const state = await run(null);
  if (!state?.snapshot)
    return show(state?.error || "Review this form and submit on the employer site.");
  show(
    role +
      " · " +
      new URL(review.url).hostname +
      "\n" +
      packet.name +
      " · " +
      packet.email +
      "\n" +
      state.file +
      "\n\nCheck all answers on the form. Clicking Submit application will send it to the employer.",
  );
  send.hidden = false;
  send.onclick = async () => {
    send.disabled = true;
    try {
      const { packet: current, attempts = {} } = await chrome.storage.session.get([
        "packet",
        "attempts",
      ]);
      if (current?.expires !== packet.expires || attempts[target] || Date.now() >= packet.expires)
        return show("Application expired or already attempted. Check the employer page.");
      await chrome.storage.session.set({ attempts: { ...attempts, [target]: Date.now() } });
      await reset();
      const result = await run(state.snapshot);
      if (result?.error) {
        delete attempts[target];
        await chrome.storage.session.set({ attempts });
        return show(result.error);
      }
      show(
        "Submission requested. Check for confirmation on the employer site before marking as applied.",
      );
    } catch {
      show("Couldn’t verify the result. Check the employer site before retrying.");
    }
  };
}

// Executed inside the selected document. Only a single native application form qualifies.
function checkForm(url, expires, email, snapshot) {
  const error =
    "Review and submit manually. This form is incomplete, has changed or isn’t supported.";
  if (location.href !== url || location.protocol !== "https:" || Date.now() >= expires || !email)
    return { error };
  const buttons = Array.from(document.querySelectorAll('button,input[type="submit"]')).filter(
    (b) =>
      b.type === "submit" &&
      b.form &&
      !b.disabled &&
      b.getClientRects().length &&
      getComputedStyle(b).visibility === "visible" &&
      /^(submit application|send application|apply now)$/i.test(
        (b.innerText || b.value || "").trim(),
      ),
  );
  if (buttons.length !== 1) return { error };
  const btn = buttons[0],
    form = btn.form;
  if (
    form.method !== "post" ||
    new URL(form.action).origin !== location.origin ||
    form.noValidate ||
    btn.formNoValidate ||
    btn.hasAttribute("formaction") ||
    btn.hasAttribute("formmethod") ||
    !form.checkValidity()
  )
    return { error };
  const fields = Array.from(form.elements);
  const files = fields.filter((f) => f.type === "file" && f.files.length);
  if (
    files.length !== 1 ||
    files[0].files.length !== 1 ||
    files[0].files[0].name !== "Resume.pdf" ||
    files[0].files[0] !== globalThis.fintechResume ||
    !fields.some((f) => f.type === "email" && f.value === email) ||
    fields.some((f) => f.type === "password")
  )
    return { error };
  const file = files[0].files[0];
  const current = JSON.stringify([
    form.action,
    btn.name,
    btn.value,
    file.size,
    file.lastModified,
    fields.map((f) => [
      f.name,
      f.type,
      f.value,
      f.checked,
      f.disabled,
      f.selectedOptions && Array.from(f.selectedOptions, (o) => o.value),
    ]),
  ]);
  if (snapshot === null) return { snapshot: current, file: file.name };
  if (snapshot !== current) return { error };
  delete globalThis.fintechResume;
  form.requestSubmit(btn);
  return { requested: true };
}
main().catch(() =>
  show("This tab does not support auto-apply. Please complete the form manually."),
);
