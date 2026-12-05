### Design notes

Direction: "Gram stain". The page is a glass slide; colour comes from the two stains every microbiology student knows, crystal violet and safranin. One signature element, an animated culture plate in the hero, carries the biology; everything else stays quiet.

### Colour (light / dark)
Dark mode is dark-field microscopy: a deep violet-black field with glowing stains.
·	bg #f2f4ee / #12111c: page (glass). surface #fbfcf8 / #1b1a28: cards (coverslip).
·	ink #1d1a2b / #ece9f4. muted #5c5870 / #a7a2ba.
·	violet #4b2a7a / #b9a0ec: crystal violet. Buttons, links, active nav, cell outlines.
·	safranin #b8325f / #f08cab: eyebrow, rod-shaped bullets, publication slide label, bacilli.
·	iodine #b5852a / #e3b75c: used only for colonies on the plate.
·	agar gradient #f6efd3 to #e7dcae / #2a2638 to #1a1826: plate medium only.

### Type
Bricolage Grotesque (800 headings, 600 UI) for an organic, slightly irregular display voice. Literata serif for body at 17px, line-height 1.75, measure 62ch.
Biology motifs, and where they appear
·	Hero: streak plate with colonies, bacilli, a dividing cell, a diatom and a cocci chain, framed by an eyepiece reticle. The only ambient motion (slow drift, off for reduced motion).
·	Section headings: a small stained cell (violet membrane, safranin nucleus) instead of numbers, since sections are not a sequence.
·	List bullets: rods (bacilli). Achievement list: hollow cocci.
·	Research outputs: cards styled as labelled microscope slides, with a frosted label strip on the left (pink for the publication).
·	SGPA: violet-to-safranin stained bands.
·	Favicon and brand mark: a cell.

### Behaviour (script.js)
Theme toggle (remembers choice), scroll progress bar, active-section nav, SGPA bands fill when visible, accessible lightbox, skip link. Per-section fade-in reveals and count-up were removed to keep motion to one moment. All degrade without JavaScript.
