(() => {
  const script = document.currentScript
  if (!(script instanceof HTMLScriptElement)) return
  if (document.getElementById("vp-verse-ai-consultant")) return

  const link = document.createElement("a")
  link.id = "vp-verse-ai-consultant"
  link.href = new URL("/bg/vp-verse", script.src).toString()
  link.target = "_blank"
  link.rel = "noopener noreferrer"
  link.textContent = "VP VERSE AI Консултант (24/7)"
  link.setAttribute("aria-label", "VP VERSE AI Консултант (24/7)")
  link.style.cssText = [
    "position:fixed",
    "right:24px",
    "bottom:24px",
    "z-index:2147483647",
    "display:inline-flex",
    "align-items:center",
    "justify-content:center",
    "min-height:48px",
    "padding:0 20px",
    "border:1px solid #d8ae5b",
    "border-radius:8px",
    "background:#07111f",
    "color:#f4f1e9",
    "font:600 14px/1.2 Arial,sans-serif",
    "text-decoration:none",
    "box-shadow:0 8px 24px rgba(0,0,0,.2)",
  ].join(";")
  link.addEventListener("mouseenter", () => { link.style.backgroundColor = "#142338" })
  link.addEventListener("mouseleave", () => { link.style.backgroundColor = "#07111f" })
  document.body.append(link)
})()
