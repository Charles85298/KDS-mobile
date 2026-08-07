KD'S MOBILE SERVICES — REDESIGNED STATIC WEBSITE
================================================

FOCUS
Electrical • Solar • Handyman
All automotive repair content has been removed from this redesign.

CONTACT
Phone: 623-204-0213
Email: kdsmobile23@gmail.com

CONTACT FORM
The form in contact.html uses FormSubmit.co and sends requests to:
kdsmobile23@gmail.com

IMPORTANT: The first submission after the site is live will trigger an activation email from FormSubmit. Kyle must open that email and approve the form once. After activation, form submissions are delivered by email.

FILES
index.html              Homepage
electrical.html         Electrical services
solar.html              Solar services
handyman.html            Handyman services
projects.html            Project gallery
service-areas.html       West Valley service areas
about.html               About Kyle / KD's
contact.html             Contact + email estimate form
404.html                 Custom not-found page
robots.txt               Search engine instructions
sitemap.xml              Basic sitemap
assets/css/styles.css    Site styling
assets/js/main.js        Mobile menu + scroll reveals
assets/images/           Logo and Kyle's images

DEPLOYMENT
Upload the CONTENTS of this folder to the web root for kdmobileservice.com.
If replacing a WordPress site, back up the existing site/database first.

SEO / LEGAL NOTE
This redesign intentionally avoids claiming that KD's is a licensed electrician, licensed contractor, ASE certified, or otherwise certified. Add those claims only if Kyle can substantiate them.

NEXT CONTENT TO ADD
- Real customer reviews
- More project photos / before-and-after photos
- Confirmed exact service list
- Confirmed exact service area
- Social links / Google Business Profile link


CODE READABILITY UPDATE
-----------------------
All HTML pages have been reformatted with indentation and major section comments.
The shared CSS file is expanded into readable blocks and includes comments for major layout areas.
The JavaScript file includes comments for mobile navigation, scroll animations, and the copyright year.

Tip: Search for "====" or the all-caps comment headings in HTML/CSS to jump quickly between major website sections.

LIGHT / DARK MODE
-----------------
Every page now includes a Light / Dark theme button in the main header.
The visitor's selection is saved in the browser using localStorage under
"kds-theme". If the visitor has never selected a mode, the site follows
the device/browser color-scheme preference automatically.

Theme code locations:
- assets/css/styles.css -> "LIGHT / DARK THEME CONTROLS"
- assets/js/main.js -> "LIGHT / DARK MODE"
- Each HTML <head> -> "THEME INITIALIZER"


FINAL BUILD NOTES
-----------------
- The KD's round logo now has a transparent outer background.
  This prevents a black square from appearing around it in Light Mode.
- Light Mode / Dark Mode remains available on every main page.
- Added a dedicated Reviews page. It intentionally contains no invented
  customer testimonials; verified reviews can be added later.
- Generated/placeholder service imagery remains in place until Kyle
  provides additional real project photos.


HEADER / BUTTON UPDATE
----------------------
- Removed the red "Get a Free Estimate" button from the site header.
- Moved the Light/Dark Mode toggle to the far right on desktop.
- Changed the header telephone number from red to blue.
- Changed red CTA buttons to a lighter blue while preserving their
  existing class names to keep future maintenance simple.


HEADER SYNC UPDATE
------------------
All primary HTML pages now use index.html as the master header/menu layout. Each page keeps its own active menu item.
