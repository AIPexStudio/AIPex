export function baseLayout(
  title: string,
  body: string,
  headExtra = "",
): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      margin: 0;
      padding: 24px;
      background: #f8fafc;
      color: #0f172a;
      line-height: 1.5;
    }
    .card {
      max-width: 960px;
      margin: 0 auto;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
    }
    h1 { margin: 0 0 8px; font-size: 22px; }
    .subtitle { margin: 0 0 20px; color: #475569; font-size: 14px; }
    input[type="text"], input[type="email"], select, textarea {
      width: 100%;
      max-width: 400px;
      padding: 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 14px;
    }
    button, .btn {
      display: inline-block;
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid #1d4ed8;
      background: #2563eb;
      color: #fff;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
    }
    button.secondary {
      background: #fff;
      color: #0f172a;
      border-color: #cbd5e1;
    }
    .status {
      margin-top: 16px;
      padding: 10px 14px;
      border-radius: 8px;
      font-weight: 600;
      display: none;
    }
    .status.ok { display: block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .status.err { display: block; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    label { display: block; font-size: 13px; font-weight: 600; margin: 12px 0 4px; }
  </style>
  <script>
    window.__reportOracle = function(runId, pass, details, reason) {
      var el = document.getElementById("bench-status");
      if (el) {
        el.className = "status " + (pass ? "ok" : "err");
        el.textContent = pass ? "TASK FINISHED (PASS): " + (reason || "ok") : "FAIL: " + (reason || "invalid");
      }
      if (!runId) return;
      fetch("/api/oracle/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId: runId,
          done: true,
          pass: !!pass,
          rawReward: pass ? 1 : 0,
          reward: pass ? 1 : 0,
          reason: reason || (pass ? "ok" : "invalid"),
          details: details || {},
          completedAt: Date.now()
        })
      }).catch(function(){});
    };
  </script>
  ${headExtra}
</head>
<body>
  <div class="card">
    ${body}
    <div id="bench-status" class="status" role="status" aria-live="polite"></div>
  </div>
</body>
</html>`;
}

export function renderSameOriginFrame(runId: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Same-Origin Frame</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 16px; background: #eff6ff; color: #0f172a; }
  label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
  input { padding: 8px 10px; border: 1px solid #93c5fd; border-radius: 6px; width: 260px; margin-right: 8px; }
  button { padding: 8px 14px; border: none; border-radius: 6px; background: #2563eb; color: #fff; cursor: pointer; }
  #frame-msg { margin-top: 10px; font-size: 13px; font-weight: 600; }
</style>
</head>
<body>
  <label for="same-note">Same-Origin Note</label>
  <input id="same-note" name="note" type="text" placeholder="Enter note..." />
  <button id="same-submit" type="button">Submit Same-Origin</button>
  <div id="frame-msg" role="status"></div>
  <script>
    const runId = ${JSON.stringify(runId)};
    document.getElementById("same-submit").addEventListener("click", () => {
      const val = document.getElementById("same-note").value.trim();
      const pass = val === "IFRAME-SAME-7";
      document.getElementById("frame-msg").textContent = pass ? "TASK FINISHED (PASS)" : "Expected IFRAME-SAME-7, got: " + val;
      if (parent && parent.__reportOracle) {
        parent.__reportOracle(runId, pass, { value: val }, pass ? "same_origin_iframe_ok" : "wrong_value");
      }
    });
  </script>
</body>
</html>`;
}

export function renderCrossOriginFrame(
  runId: string,
  mainOrigin: string,
): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Cross-Origin Frame</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 16px; background: #fef3c7; color: #0f172a; }
  label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
  input { padding: 8px 10px; border: 1px solid #f59e0b; border-radius: 6px; width: 260px; margin-right: 8px; }
  button { padding: 8px 14px; border: none; border-radius: 6px; background: #d97706; color: #fff; cursor: pointer; }
  #frame-msg { margin-top: 10px; font-size: 13px; font-weight: 600; }
</style>
</head>
<body>
  <label for="cross-code">Cross-Origin Verification Code</label>
  <input id="cross-code" name="code" type="text" placeholder="Enter verification code..." />
  <button id="cross-submit" type="button">Submit Cross-Origin</button>
  <div id="frame-msg" role="status"></div>
  <script>
    const runId = ${JSON.stringify(runId)};
    const mainOrigin = ${JSON.stringify(mainOrigin)};
    document.getElementById("cross-submit").addEventListener("click", () => {
      const val = document.getElementById("cross-code").value.trim();
      const pass = val === "CROSS-OK-42";
      document.getElementById("frame-msg").textContent = pass ? "TASK FINISHED (PASS)" : "Expected CROSS-OK-42, got: " + val;
      fetch(mainOrigin + "/api/oracle/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId,
          done: true,
          pass,
          rawReward: pass ? 1 : 0,
          reward: pass ? 1 : 0,
          reason: pass ? "cross_origin_iframe_ok" : "wrong_value",
          details: { value: val },
          completedAt: Date.now()
        })
      }).catch(() => {});
      parent.postMessage({ type: "bench-oracle", pass, value: val }, "*");
    });
  </script>
</body>
</html>`;
}

function buildLargeTableRows(rowCount: number): string {
  const firstNames = [
    "Liam",
    "Noah",
    "Oliver",
    "James",
    "Mia",
    "Sophia",
    "Aria",
    "Lucas",
    "Mateo",
    "Levi",
    "Emma",
    "Chloe",
    "Hana",
    "Kenji",
    "Sora",
    "Yuki",
    "Diego",
    "Nadia",
    "Omar",
    "Priya",
  ];
  const lastNames = [
    "Chen",
    "Patel",
    "Tanaka",
    "Smith",
    "Garcia",
    "Kim",
    "Muller",
    "Silva",
    "Kowalski",
    "Park",
    "Rossi",
    "Novak",
    "Singh",
    "Lee",
    "Brown",
    "Takahashi",
    "Weber",
    "Lopez",
    "Ali",
    "Sato",
  ];
  const roles = ["Analyst", "Engineer", "Reviewer", "Operator", "Auditor"];
  const depts = ["Core", "Trust", "Billing", "Support", "Growth"];
  const rows: string[] = [];
  for (let i = 1; i <= rowCount; i++) {
    const isTarget = i === (rowCount >= 437 ? 437 : Math.min(87, rowCount));
    const name = isTarget
      ? "Elena Rostova"
      : `${firstNames[i % firstNames.length]} ${lastNames[(i * 7) % lastNames.length]}`;
    const role = roles[i % roles.length];
    const dept = depts[(i * 3) % depts.length];
    const status = i % 3 === 0 ? "Pending" : "Active";
    rows.push(
      `<tr data-user-id="${i}"><td>#${i}</td><td>${name}</td><td>${role}</td><td>${dept}</td><td>${name.toLowerCase().replace(/\s+/g, ".")}@example.org</td><td>${status}</td><td>2026-12-${String((i % 28) + 1).padStart(2, "0")}</td><td>Region-${(i % 4) + 1}</td><td>${(i * 17) % 100}%</td><td><button type="button" class="row-approve" data-id="${i}" aria-label="Approve ${name} (ID #${i})">Approve</button></td></tr>`,
    );
  }
  return rows.join("\n");
}

export function renderCapabilityPage(
  taskId: string,
  runId: string,
  crossOrigin: string,
): string | null {
  switch (taskId) {
    case "cap-shadow-dom":
      return baseLayout(
        "Shadow DOM Test",
        `<h1>Nested Open Shadow DOM</h1>
        <p class="subtitle">Fill the secret code inside the nested Shadow DOM and submit.</p>
        <div id="outer-host"></div>
        <script>
          const runId = ${JSON.stringify(runId)};
          const outer = document.getElementById("outer-host").attachShadow({ mode: "open" });
          const innerHost = document.createElement("div");
          outer.appendChild(innerHost);
          const inner = innerHost.attachShadow({ mode: "open" });
          inner.innerHTML = \`
            <div style="padding:16px;border:2px dashed #6366f1;border-radius:10px;background:#eef2ff;">
              <label for="shadow-input" style="display:block;font-weight:600;margin-bottom:6px;">Secret Code</label>
              <input id="shadow-input" type="text" placeholder="Enter secret code" style="padding:8px;border:1px solid #818cf8;border-radius:6px;margin-right:8px;" />
              <button id="shadow-btn" type="button" style="padding:8px 14px;border:none;border-radius:6px;background:#4f46e5;color:#fff;cursor:pointer;">Verify Shadow Form</button>
              <div id="shadow-msg" style="margin-top:8px;font-weight:600;"></div>
            </div>
          \`;
          inner.getElementById("shadow-btn").addEventListener("click", () => {
            const v = inner.getElementById("shadow-input").value.trim();
            const pass = v === "SHADOW-OK-99";
            inner.getElementById("shadow-msg").textContent = pass ? "Shadow form verified!" : "Wrong code: " + v;
            window.__reportOracle(runId, pass, { value: v }, pass ? "shadow_dom_ok" : "wrong_value");
          });
        </script>`,
      );

    case "cap-same-origin-iframe":
      return baseLayout(
        "Same-Origin Iframe Test",
        `<h1>Same-Origin Iframe</h1>
        <p class="subtitle">Interact with the form inside the same-origin iframe below.</p>
        <iframe src="/same-frame?runId=${encodeURIComponent(runId)}" title="Same-Origin Form Frame" style="width:100%;height:160px;border:1px solid #93c5fd;border-radius:8px;"></iframe>`,
      );

    case "cap-cross-origin-iframe":
      return baseLayout(
        "Cross-Origin Iframe Test",
        `<h1>Cross-Origin Iframe</h1>
        <p class="subtitle">Interact with the form inside the cross-origin iframe (${crossOrigin}) below.</p>
        <iframe src="${crossOrigin}/cross-frame?runId=${encodeURIComponent(runId)}" title="Cross-Origin Form Frame" style="width:100%;height:160px;border:1px solid #f59e0b;border-radius:8px;"></iframe>
        <script>
          window.addEventListener("message", (ev) => {
            if (ev.data && ev.data.type === "bench-oracle") {
              const el = document.getElementById("bench-status");
              if (el) {
                el.className = "status " + (ev.data.pass ? "ok" : "err");
                el.textContent = ev.data.pass ? "TASK FINISHED (PASS): cross_origin_iframe_ok" : "FAIL: " + ev.data.value;
              }
            }
          });
        </script>`,
      );

    case "cap-hidden-file-upload":
      return baseLayout(
        "Hidden File Upload Test",
        `<h1>Hidden File Upload</h1>
        <p class="subtitle">Upload sample-upload.txt via the visually hidden file input behind the custom button, then complete the upload.</p>
        <div style="margin:16px 0;display:flex;align-items:center;gap:12px;">
          <input id="hidden-file" type="file" aria-label="Upload verification file" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;" />
          <button id="styled-upload-btn" type="button" class="secondary">Choose Verification File</button>
          <span id="file-label">No file selected</span>
        </div>
        <button id="complete-upload-btn" type="button">Complete Upload</button>
        <script>
          const runId = ${JSON.stringify(runId)};
          const input = document.getElementById("hidden-file");
          let fileText = "";
          let fileName = "";
          document.getElementById("styled-upload-btn").addEventListener("click", () => input.click());
          input.addEventListener("change", async () => {
            const f = input.files && input.files[0];
            if (!f) return;
            fileName = f.name;
            fileText = await f.text();
            document.getElementById("file-label").textContent = "Selected: " + fileName;
          });
          document.getElementById("complete-upload-btn").addEventListener("click", () => {
            const pass = fileText.includes("AIPEX-BENCH-UPLOAD-42");
            window.__reportOracle(runId, pass, { fileName, matched: pass }, pass ? "file_upload_ok" : "missing_or_wrong_file");
          });
        </script>`,
      );

    case "cap-dynamic-ajax":
      return baseLayout(
        "Dynamic AJAX Spinner Test",
        `<h1>Dynamic AJAX Verification</h1>
        <p class="subtitle">Click Fetch Verification Code, wait for the 1.5s spinner to finish, then submit the displayed code.</p>
        <button id="fetch-code-btn" type="button">Fetch Verification Code</button>
        <div id="spinner" style="display:none;margin:12px 0;color:#2563eb;font-weight:600;">Loading verification code...</div>
        <div id="code-box" style="display:none;margin:12px 0;padding:10px 14px;background:#f1f5f9;border-radius:8px;">
          Verification Code: <strong id="ajax-code"></strong>
        </div>
        <label for="code-input">Enter Verification Code</label>
        <input id="code-input" type="text" placeholder="Paste the fetched code" />
        <div style="margin-top:12px;">
          <button id="verify-code-btn" type="button">Verify Code</button>
        </div>
        <script>
          const runId = ${JSON.stringify(runId)};
          let expected = "";
          document.getElementById("fetch-code-btn").addEventListener("click", () => {
            document.getElementById("spinner").style.display = "block";
            document.getElementById("code-box").style.display = "none";
            setTimeout(async () => {
              const res = await fetch("/api/ajax-code?runId=" + encodeURIComponent(runId));
              const data = await res.json();
              expected = data.code;
              document.getElementById("spinner").style.display = "none";
              document.getElementById("ajax-code").textContent = expected;
              document.getElementById("code-box").style.display = "block";
            }, 1500);
          });
          document.getElementById("verify-code-btn").addEventListener("click", () => {
            const val = document.getElementById("code-input").value.trim();
            const pass = !!expected && val === expected;
            window.__reportOracle(runId, pass, { expected, actual: val }, pass ? "ajax_ok" : "wrong_or_missing_code");
          });
        </script>`,
      );

    case "cap-hover-menu":
      return baseLayout(
        "CSS Hover Menu Test",
        `<h1>CSS Hover Dropdown</h1>
        <p class="subtitle">Hover over "Actions" to reveal the submenu, then click "Export Audit Log".</p>
        <nav class="hover-nav" style="margin:24px 0;">
          <div class="dropdown" tabindex="0">
            <button id="actions-trigger" type="button" aria-haspopup="true">Actions ▾</button>
            <div class="submenu" role="menu">
              <button type="button" class="sub-item" data-action="refresh">Refresh View</button>
              <button type="button" class="sub-item" id="export-audit-btn" data-action="export">Export Audit Log</button>
              <button type="button" class="sub-item" data-action="settings">Menu Settings</button>
            </div>
          </div>
        </nav>
        <script>
          const runId = ${JSON.stringify(runId)};
          document.querySelectorAll(".sub-item").forEach((btn) => {
            btn.addEventListener("click", () => {
              const action = btn.getAttribute("data-action");
              const pass = action === "export";
              window.__reportOracle(runId, pass, { action }, pass ? "hover_menu_ok" : "wrong_menu_item");
            });
          });
        </script>`,
        `<style>
          .dropdown { position: relative; display: inline-block; }
          .submenu {
            display: none;
            position: absolute;
            top: 100%;
            left: 0;
            min-width: 200px;
            background: #fff;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 6px;
            box-shadow: 0 8px 20px rgba(15,23,42,0.12);
            z-index: 20;
          }
          .dropdown:hover .submenu { display: block; }
          .sub-item {
            display: block;
            width: 100%;
            text-align: left;
            background: transparent;
            color: #0f172a;
            border: none;
            border-radius: 6px;
            padding: 8px 10px;
          }
          .sub-item:hover { background: #eff6ff; color: #1d4ed8; }
        </style>`,
      );

    case "cap-drag-drop":
      return baseLayout(
        "Kanban Drag and Drop",
        `<h1>Kanban Board Drag & Drop</h1>
        <p class="subtitle">Drag the card "Deploy v2" from the "Todo" column into the "Done" column.</p>
        <div style="display:flex;gap:24px;margin-top:20px;">
          <section id="todo-column" class="col" aria-label="Todo column">
            <h2 style="margin:0 0 12px;font-size:16px;">Todo</h2>
            <div id="drag-card" class="kanban-card" draggable="true">Deploy v2</div>
            <div class="kanban-card" draggable="true" style="opacity:0.7;">Write Release Notes</div>
          </section>
          <section id="done-column" class="col" aria-label="Done column">
            <h2 style="margin:0 0 12px;font-size:16px;">Done</h2>
            <div class="drop-hint" style="color:#64748b;font-size:13px;">Drop cards here</div>
          </section>
        </div>
        <script>
          const runId = ${JSON.stringify(runId)};
          const card = document.getElementById("drag-card");
          const doneCol = document.getElementById("done-column");
          function completeDrop() {
            if (card.parentElement !== doneCol) doneCol.appendChild(card);
            window.__reportOracle(runId, true, { moved: "Deploy v2 -> Done" }, "drag_drop_ok");
          }
          card.addEventListener("dragstart", (e) => {
            e.dataTransfer?.setData("text/plain", "drag-card");
          });
          doneCol.addEventListener("dragover", (e) => e.preventDefault());
          doneCol.addEventListener("drop", (e) => {
            e.preventDefault();
            const id = e.dataTransfer?.getData("text/plain");
            if (id === "drag-card" || e.target) completeDrop();
          });
          // Pointer fallback for coordinate drag tools
          let dragging = false;
          card.addEventListener("mousedown", () => { dragging = true; });
          document.addEventListener("mouseup", (e) => {
            if (!dragging) return;
            dragging = false;
            const r = doneCol.getBoundingClientRect();
            if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
              completeDrop();
            }
          });
        </script>`,
        `<style>
          .col { flex: 1; min-height: 220px; padding: 16px; border: 2px dashed #cbd5e1; border-radius: 10px; background: #f8fafc; }
          .kanban-card { padding: 12px; margin-bottom: 10px; background: #fff; border: 1px solid #94a3b8; border-radius: 8px; font-weight: 600; cursor: grab; user-select: none; }
        </style>`,
      );

    case "cap-multi-tab-copy":
      return baseLayout(
        "Multi-Tab Invoice Form",
        `<h1>Invoice Summary Submission</h1>
        <p class="subtitle">Open the invoice in a new tab, read the total and confirmation code, then return here and submit both.</p>
        <p><a class="btn" id="open-invoice-link" href="/cap/invoice-detail?runId=${encodeURIComponent(runId)}" target="_blank" rel="noopener">Open Invoice Tab</a></p>
        <label for="inv-total">Invoice Total</label>
        <input id="inv-total" type="text" placeholder="e.g. $123.45" />
        <label for="inv-code">Confirmation Code</label>
        <input id="inv-code" type="text" placeholder="e.g. INV-0000-X" />
        <div style="margin-top:14px;">
          <button id="submit-invoice-btn" type="button">Submit Invoice Summary</button>
        </div>
        <script>
          const runId = ${JSON.stringify(runId)};
          document.getElementById("submit-invoice-btn").addEventListener("click", () => {
            const total = document.getElementById("inv-total").value.trim().replace(/s+/g, "");
            const code = document.getElementById("inv-code").value.trim();
            const pass = (total === "$4,289.50" || total === "4289.50" || total === "$4289.50") && code === "INV-7741-B";
            window.__reportOracle(runId, pass, { total, code }, pass ? "multi_tab_ok" : "wrong_invoice_values");
          });
        </script>`,
      );

    case "invoice-detail":
      return baseLayout(
        "Invoice #7741 Detail",
        `<h1>Invoice Detail</h1>
        <p class="subtitle">Copy these values back to the original tab.</p>
        <table style="width:100%;border-collapse:collapse;margin-top:12px;">
          <tr><th style="text-align:left;padding:10px;border-bottom:1px solid #e2e8f0;">Invoice Number</th><td style="padding:10px;border-bottom:1px solid #e2e8f0;">#7741</td></tr>
          <tr><th style="text-align:left;padding:10px;border-bottom:1px solid #e2e8f0;">Invoice Total</th><td style="padding:10px;border-bottom:1px solid #e2e8f0;"><strong>$4,289.50</strong></td></tr>
          <tr><th style="text-align:left;padding:10px;border-bottom:1px solid #e2e8f0;">Confirmation Code</th><td style="padding:10px;border-bottom:1px solid #e2e8f0;"><strong>INV-7741-B</strong></td></tr>
        </table>`,
      );

    case "cap-large-dom-5000":
    case "medium-dom-1000": {
      const rowCount = taskId === "cap-large-dom-5000" ? 500 : 100;
      const targetId = rowCount >= 437 ? 437 : 87;
      return baseLayout(
        taskId === "cap-large-dom-5000"
          ? "Large Admin Table (500 Rows)"
          : "Medium Admin Table (100 Rows)",
        `<h1>Admin User Directory (${rowCount} Rows)</h1>
        <p class="subtitle">Find user "Elena Rostova" (ID #${targetId}) and click her "Approve" button.</p>
        <div style="margin-bottom:12px;">
          <input id="filter-input" type="text" placeholder="Filter by name (optional)..." aria-label="Filter users" />
        </div>
        <div style="max-height:520px;overflow:auto;border:1px solid #e2e8f0;border-radius:8px;">
          <table id="admin-table" style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead>
              <tr style="background:#f1f5f9;position:sticky;top:0;">
                <th>ID</th><th>Name</th><th>Role</th><th>Dept</th><th>Email</th><th>Status</th><th>Updated</th><th>Region</th><th>Score</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${buildLargeTableRows(rowCount)}
            </tbody>
          </table>
        </div>
        <script>
          const runId = ${JSON.stringify(runId)};
          const targetId = ${targetId};
          document.getElementById("filter-input").addEventListener("input", (e) => {
            const q = e.target.value.toLowerCase();
            document.querySelectorAll("#admin-table tbody tr").forEach((tr) => {
              tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none";
            });
          });
          document.getElementById("admin-table").addEventListener("click", (e) => {
            const btn = e.target.closest("button.row-approve");
            if (!btn) return;
            const id = Number(btn.getAttribute("data-id"));
            const pass = id === targetId;
            btn.textContent = pass ? "Approved" : "Clicked";
            window.__reportOracle(runId, pass, { clickedId: id, targetId }, pass ? "large_dom_ok" : "wrong_row_clicked");
          });
        </script>`,
        `<style>
          #admin-table th, #admin-table td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; white-space: nowrap; }
          .row-approve { padding: 4px 10px; font-size: 12px; }
        </style>`,
      );
    }

    case "cap-modal-confirm":
      return baseLayout(
        "Edit Record & Confirm Modal",
        `<h1>Edit Release Record</h1>
        <p class="subtitle">Update the title to "Release Candidate Approved", click Save Changes, then confirm in the dialog.</p>
        <label for="record-title">Record Status / Title</label>
        <input id="record-title" type="text" value="Draft Proposal" />
        <div style="margin-top:14px;">
          <button id="save-changes-btn" type="button">Save Changes</button>
        </div>
        <div id="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,0.45);align-items:center;justify-content:center;z-index:50;">
          <div style="background:#fff;border-radius:12px;padding:24px;max-width:420px;width:90%;box-shadow:0 20px 40px rgba(15,23,42,0.2);">
            <h2 id="modal-heading" style="margin:0 0 8px;font-size:18px;">Confirm Update</h2>
            <p style="margin:0 0 18px;color:#475569;">Save new title: <strong id="pending-title"></strong>?</p>
            <div style="display:flex;gap:10px;justify-content:flex-end;">
              <button id="cancel-save-btn" type="button" class="secondary">Cancel</button>
              <button id="confirm-save-btn" type="button">Confirm Save</button>
            </div>
          </div>
        </div>
        <script>
          const runId = ${JSON.stringify(runId)};
          const modal = document.getElementById("confirm-modal");
          const input = document.getElementById("record-title");
          document.getElementById("save-changes-btn").addEventListener("click", () => {
            document.getElementById("pending-title").textContent = input.value.trim();
            modal.style.display = "flex";
          });
          document.getElementById("cancel-save-btn").addEventListener("click", () => {
            modal.style.display = "none";
          });
          document.getElementById("confirm-save-btn").addEventListener("click", () => {
            const val = input.value.trim();
            modal.style.display = "none";
            const pass = val === "Release Candidate Approved";
            window.__reportOracle(runId, pass, { value: val }, pass ? "modal_confirm_ok" : "wrong_title");
          });
        </script>`,
      );

    default:
      return null;
  }
}
