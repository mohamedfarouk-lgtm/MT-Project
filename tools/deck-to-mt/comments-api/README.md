# Deck → MT comments API (read-only)

A Google Apps Script web app that returns, as JSON, every picture of a Google Slides deck together with the comments written on it.
The Deck → MT bookmark (v1.6+) calls it by itself during "Read deck".

- Deployed by: mohamed.abdelaziz@nagwa.com, "Execute as: Me", "Who has access: Anyone". It never writes to a deck.
- Current URL: https://script.google.com/macros/s/AKfycbwEAT9gefi7Y9TAQ6qPuIY053OGiYApxZ_ASECCDZTWvt7cCptmqP9fCVYbsE2V61O0mg/exec
- Use: `<url>?deck=<Slides link or ID>`. The deck must be readable by the deployer (it runs as them).
- The bookmark uses this URL by default; override with localStorage key `d2m-api-url`.
- Needs: Slides advanced service + Drive advanced service enabled; scopes presentations.readonly, drive.readonly, script.external_request.
- Why Drive: the Slides API has no comment fields. Comments come from Drive comments.list; each anchor is JSON like
  `{"type":"shape","page":"<slideId>","targets":["<objectId>"]}` (picture comments) or `{"type":"page","pages":["<slideId>"]}` (slide comments).
- Output per slide: `pictures[] {objectId, alt, x, y, w, h (EMU), comments[]}`, `slideComments[]`, `staleTargets[]` (comment on a picture that was deleted/replaced); top-level `commentsOnRemovedSlides`.
- The bookmark pairs a picture in the PowerPoint export with a picture here by x/y/w/h within 2000 EMU (tested: 59 of 59 unique).
- To change the code: edit in script.google.com, Deploy → New deployment (the URL changes; update COMMENTS_API in deck2mt.js and rebuild the install page).
