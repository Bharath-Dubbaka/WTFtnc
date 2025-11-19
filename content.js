// WTFtnc Content Script (clean, stable, works everywhere)

let apiKey = null;

// Load API key first
chrome.storage.local.get(["geminiApiKey"], ({ geminiApiKey }) => {
   apiKey = geminiApiKey;

   // Only proceed if key exists
   if (apiKey) {
      waitForDOM(() => {
         if (shouldInjectWidget()) {
            injectInstantWidget(); // NEW — always inject widget
         }
      });
   }
});

// Utility: Wait until DOM fully loads
function waitForDOM(cb) {
   if (
      document.readyState === "complete" ||
      document.readyState === "interactive"
   ) {
      cb();
   } else {
      document.addEventListener("DOMContentLoaded", cb);
   }
}

/* ------------------------ SIGNUP / T&C DETECTION ------------------------ */

function isSignupPage() {
   const keywords = [
      "sign up",
      "signup",
      "register",
      "create account",
      "join",
      "get started",
      "continue",
   ];
   const headings = [...document.querySelectorAll("h1, h2, h3")];

   return headings.some((h) =>
      keywords.some((k) => h.innerText.toLowerCase().includes(k))
   );
}

function hasLegalLinks() {
   return [...document.querySelectorAll("a")].some((a) => {
      const t = a.innerText.toLowerCase();
      return (
         t.includes("terms") || t.includes("privacy") || t.includes("policy")
      );
   });
}

function hasLegalText() {
   const txt = document.body.innerText.toLowerCase();
   return txt.includes("you agree") || txt.includes("by signing up");
}

function hasSignupForm() {
   const email = document.querySelector("input[type=email]");
   const password = document.querySelector("input[type=password]");
   return email && password;
}

function shouldInjectWidget() {
   return (
      isSignupPage() || hasLegalLinks() || hasLegalText() || hasSignupForm()
   );
}

/* ------------------------ AUTO-INJECT WIDGET ------------------------ */

function injectInstantWidget() {
   if (document.querySelector(".wtftnc-widget")) return;

   const widget = document.createElement("div");
   widget.className = "wtftnc-widget";
   widget.style.cssText = `
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 999999;
      background: white;
      padding: 12px;
      border-radius: 10px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      width: 260px;
      font-family: sans-serif;
   `;

   widget.innerHTML = `
      <div>
         <strong>🤔 WTFtnc</strong>
         <button class="wtf-analyze-btn" style="float:right;">Analyze</button>
      </div>
      <div class="wtf-status" style="margin-top:10px;font-size:14px;">
         T&C widget loaded. Click Analyze.
      </div>
   `;

   document.body.appendChild(widget);

   // When user clicks Analyze:
   //    widget.querySelector(".wtf-analyze-btn").addEventListener("click", () => {
   //       const link = findTncLink();
   //       if (!link) {
   //          widget.querySelector(".wtf-status").innerText =
   //             "⚠️ No Terms & Conditions link detected.";
   //          return;
   //       }
   //       analyzeTnC(link, widget);
   //    });

   // Button click listener INSIDE content script
   widget.querySelector(".wtf-analyze-btn").onclick = async () => {
      const status = widget.querySelector(".wtf-status");
      status.innerText = "⏳ Summarizing...";

      chrome.runtime.sendMessage(
         { type: "ANALYZE_TNC", text: document.body.innerText, apiKey },
         (response) => {
            if (!response || !response.ok) {
               status.innerText = "❌ Error: " + (response?.error || "unknown");
               return;
            }

            status.innerText =
               response.result?.candidates?.[0]?.content?.parts?.[0]?.text ||
               "❌ Empty response";
         }
      );
   };
}

/* ------------------------ FIND T&C LINK ------------------------ */

function findTncLink() {
   const link = [...document.querySelectorAll("a")].find((a) => {
      const t = a.innerText.toLowerCase();
      return (
         t.includes("terms") || t.includes("privacy") || t.includes("policy")
      );
   });
   return link ? link.href : null;
}

/* ------------------------ ANALYZE T&C ------------------------ */

let cache = {};

async function analyzeTnC(url, widget) {
   const status = widget.querySelector(".wtf-status");
   status.innerText = "⏳ Fetching T&C...";

   try {
      let text = "";

      if (cache[url]) {
         text = cache[url];
      } else {
         const res = await fetch(url);
         const html = await res.text();
         const doc = new DOMParser().parseFromString(html, "text/html");

         doc.querySelectorAll("script, style").forEach((el) => el.remove());
         text = doc.body.innerText.replace(/\s+/g, " ").slice(0, 15000);

         cache[url] = text;
      }

      status.innerText = "🤖 Summarizing...";

      const summary = await callGemini(`Summarize these T&C:\n\n${text}`);

      status.innerText = "📋 Summary:\n\n" + summary;
   } catch (e) {
      status.innerText = "❌ Error: " + e.message;
   }
}

/* ------------------------ GEMINI API CALL ------------------------ */

async function callGemini(prompt) {
   return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
         { action: "gemini", prompt, apiKey },
         (res) => {
            if (!res) {
               reject("No response from background");
               return;
            }

            if (!res.ok) {
               reject(res.error || "Gemini request failed");
               return;
            }

            try {
               const text =
                  res.result?.candidates?.[0]?.content?.parts?.[0]?.text;

               if (!text) {
                  reject("Gemini returned empty response");
                  return;
               }

               resolve(text);
            } catch (e) {
               reject("Invalid Gemini response structure");
            }
         }
      );
   });
}

// API key updated during runtime
chrome.storage.onChanged.addListener((changes) => {
   if (changes.geminiApiKey) location.reload();
});
