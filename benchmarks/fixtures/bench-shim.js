(() => {
  var params = new URLSearchParams(window.location.search);
  var seed = params.get("seed") || "42";
  var runId = params.get("runId") || "";
  var timeoutMs = Number(params.get("timeout") || "120000");

  var finished = false;
  var startedOnce = false;

  function showFinishedBanner(rawReward, reason) {
    var existing = document.getElementById("bench-episode-result");
    if (existing) existing.remove();
    var cover = document.getElementById("sync-task-cover");
    if (cover) cover.style.display = "none";

    var banner = document.createElement("div");
    banner.id = "bench-episode-result";
    banner.setAttribute("role", "status");
    banner.setAttribute("aria-live", "polite");
    var passed = rawReward > 0;
    banner.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:999999",
      "background:rgba(255,255,255,0.96)",
      `color:${passed ? "#065f46" : "#991b1b"}`,
      "display:flex",
      "flex-direction:column",
      "align-items:center",
      "justify-content:center",
      "font-family:system-ui,sans-serif",
      "font-size:18px",
      "font-weight:700",
      "text-align:center",
      "padding:16px",
    ].join(";");
    banner.textContent =
      "TASK FINISHED (" +
      (passed ? "PASS" : "FAIL") +
      ", rawReward=" +
      rawReward +
      (reason ? `, reason=${reason}` : "") +
      ")";
    document.body.appendChild(banner);
  }

  function reportResult(rawReward, reward, reason) {
    if (!runId) return;
    var payload = {
      runId: runId,
      done: true,
      pass: rawReward > 0,
      rawReward: rawReward,
      reward: reward,
      reason: reason || (rawReward > 0 ? "success" : "incorrect"),
      completedAt: Date.now(),
    };
    try {
      fetch("/api/oracle/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch (_e) {}
  }

  function hookCore() {
    if (typeof window.core !== "object" || !window.core) return false;
    var core = window.core;
    if (core.__benchHooked) return true;
    core.__benchHooked = true;
    core.EPISODE_MAX_TIME = timeoutMs;

    var origStartEpisode = core.startEpisode.bind(core);
    var origStartEpisodeReal = core.startEpisodeReal.bind(core);
    var origEndEpisode = core.endEpisode.bind(core);

    core.startEpisodeReal = () => {
      if (finished) return;
      core.EPISODE_MAX_TIME = timeoutMs;
      if (typeof Math.seedrandom === "function") {
        Math.seedrandom(seed);
      }
      return origStartEpisodeReal();
    };

    core.startEpisode = () => {
      if (finished) {
        const cover = document.getElementById("sync-task-cover");
        if (cover) cover.style.display = "none";
        return;
      }
      var res = origStartEpisode();
      if (!startedOnce) {
        startedOnce = true;
        setTimeout(() => {
          if (!finished && core.cover_div) {
            core.startEpisodeReal();
          }
        }, 40);
      }
      return res;
    };

    core.endEpisode = (reward, timeProportional, reason) => {
      if (finished) return;
      finished = true;
      var res = origEndEpisode(reward, timeProportional, reason);
      var raw =
        typeof window.WOB_RAW_REWARD_GLOBAL === "number"
          ? window.WOB_RAW_REWARD_GLOBAL
          : reward;
      var adj =
        typeof window.WOB_REWARD_GLOBAL === "number"
          ? window.WOB_REWARD_GLOBAL
          : reward;
      var rsn = window.WOB_REWARD_REASON || reason || null;
      reportResult(raw, adj, rsn);
      showFinishedBanner(raw, rsn);
      return res;
    };

    // If startEpisode already ran before shim executed, auto-start now
    var existingCover = document.getElementById("sync-task-cover");
    if (
      existingCover &&
      existingCover.style.display !== "none" &&
      !startedOnce
    ) {
      startedOnce = true;
      setTimeout(() => {
        if (!finished) core.startEpisodeReal();
      }, 40);
    }
    return true;
  }

  // Expose helper for debugging/inspection
  window.__benchMeta = { seed: seed, runId: runId, timeoutMs: timeoutMs };

  if (!hookCore()) {
    const iv = setInterval(() => {
      if (hookCore()) clearInterval(iv);
    }, 10);
    setTimeout(() => {
      clearInterval(iv);
    }, 5000);
  }
})();
