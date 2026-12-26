const message = document.querySelector("#message");
const go = document.querySelector("#go");
const clear = document.querySelector("#clear");
const show = (text) => (message.textContent = text);
const site = "__PORTAL_ORIGIN__";
async function reset() {
  await chrome.storage.session.remove("packet");
  clear.hidden = true;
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
  const target = dest.href.split("#")[0];
  const at = active.href.split("#")[0];
  if (dest.protocol !== "https:" || !(at === target || at === target.replace(/\/$/, "") + "/apply"))
    return show(
      "This page does not match " +
        role +
        ". Return to the original job link, or fill this page manually.",
    );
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
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: fillForm,
        args: [packet, at],
      });
      await reset();
      show(result || "No supported fields were found. Complete the form manually.");
    } catch {
      show("Couldn’t fill the form. Review the employer page manually.");
    }
  };
}
function fillForm(packet, expected) {
  if (location.href.split("#")[0] !== expected || Date.now() > packet.expires)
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
    } else {
      if (!["text", "email", "tel", "url"].includes(field.type)) continue;
      const key = labels.find((x) => Object.hasOwn(values, x) && values[x]);
      if (!key) continue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, values[key]);
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    count++;
  }
  return count
    ? "Filled " + count + " fields. Verify your details and submit manually. Nothing was submitted."
    : "";
}
main().catch(() => show("This tab does not support auto-apply. Please complete the form manually."));
