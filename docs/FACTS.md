# How a fact gets on screen

The question for every claim, as spoken or shown: **is it true, credited to the right source, and no stronger than
that source?** A careful script still fails it somewhere: our first episode's script had six spoken lines that failed
this check, and one of them had a caveat that said the opposite of its paper.

## 1. List the claims

Go through the spoken lines and everything the screen shows. A claim is anything a viewer could repeat as fact:

- every number, with its unit and any condition on it;
- every date, year and name;
- every "first", "only", "never" and "confirmed";
- every paper named for a finding;
- every story about how something happened.

Group them by the source that would settle them.

## 2. Check each one against its source

- **Open the source itself, this session.** A model's memory is not a source. Prefer the paper (its abstract page,
  then its source or full text), then the agency's own page, then a reference work.
- **Quote the sentence that settles it,** and say where it sits (page, section, table, figure).
- **Record what you couldn't open.** A verdict that rests only on an abstract or on metadata says so.
- **Check the license of each version** of a figure or picture you want to show (a journal's and a preprint's can
  differ).

One verdict a claim: verified; verified with a note (true, but a safer wording exists); overstated (the source says
less); wrong; misattributed (true, but from another source); or can't check. Then fix the script before the voice is
recorded.

## 3. Put it on screen honestly

- **Name what a picture is.** A model drawn in code is labeled a model (film 1: "A MODEL: A DARK BALL, EDGE ON" and
  "A MODEL FROM THE MEASURED MASSES, SIZES AND PERIODS · NOT A PHOTOGRAPH"), and a photograph is labeled a photograph.
- **Mark your own arithmetic.** A number worked out from sources, and not printed in any of them, says "our
  arithmetic" or "our computation" where it is credited.
- **Draw the science from the real thing.** Film 1's star field is the SAO catalog's 181,809 stars placed for one
  night and one place; its eclipses come from the measured periods; the gas stream between the two stars is
  integrated from gravity and rotation, and its credit says that is all it includes.
- **Credit every picture where it is shown, and again in the credits.** Each picture's row in its folder's
  `credits.json` holds the file, what it shows, who made it and when, the page it came from, the license as that page
  states it, the credit line, and the date it was read. `engine/assets/algol/credits.json` has 17 of them.

## 4. Keep the record

Keep the source list beside the script, one reference a line, and put it in the description. When a source is
corrected later, change the film's text and say so in the description; don't let an old wording quietly stand.
