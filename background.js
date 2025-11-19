// ---- WTFtnc Background Script -----

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
   console.log("Received message: ", msg);

   if (msg.type === "ANALYZE_TNC") {
      callGeminiAPI(msg.text, msg.apiKey)
         .then((result) => sendResponse({ ok: true, result }))
         .catch((err) => sendResponse({ ok: false, error: err.message }));

      return true; // IMPORTANT for async!
   }
});

// ---- GEMINI CALL (THE ONLY WORKING VERSION) ----

async function callGeminiAPI(text, apiKey) {
   console.log("Calling Gemini API with:", text.slice(0, 80));

   const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

   const body = {
      contents: [
         {
            parts: [
               {
                  text:
                     "Summarize this Terms & Conditions in simple bullets:\n\n" +
                     text,
               },
            ],
         },
      ],
   };

   const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
   });

   console.log("Gemini raw response: ", response);

   const data = await response.json();
   console.log("Gemini JSON: ", data);

   if (data.error) throw new Error(data.error.message);

   return data;
}
