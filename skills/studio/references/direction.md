# Finding the direction

## 1. Collect from the subject
Spend five minutes in the world of the product and write down ten concrete things: its objects, tools, materials, forms, units, words of the trade, how its people write things down, what they look at to know that all is well. For a pottery studio: cones, firing curves, glaze names, shelf height, the glow of a kiln at 1240 °C, chalk on a board.

Search if you do not know the field. Ten things you could have written for any company are zero things.

## 2. Pick one that does a job
The best idea is one the subject already uses to *show information*: a tide table, a departure board, a chart's own grid, a ruler, a stamp of approval, the colour of heat. It becomes the **signature**: the one element on the screen that could not belong to another product.

Test it:
- Does it say something, or only look like something? (Heat colour on a firing curve is a reading. Flames in the header are decoration.)
- Does it still work with ugly real data, and at 360px?
- Cover the logo: can you tell what the product is?

## 3. Let everything else step back
One loud thing needs a quiet room. Neutral surfaces, one accent for "you can press this", type in few sizes. If two things compete, the less informative one goes.

## 4. Decide the four axes on purpose
Say where this product sits, and why, in one line each. The middle of all four is where generated designs live.

| Axis | From | To |
|---|---|---|
| Density | one thing for each screen | a cockpit |
| Voice | a colleague | an institution |
| Shape | drawn with a ruler | moulded by hand |
| Contrast | whisper | shout |

## 5. Type
- Choose by job: lots of numbers want even figures and a sober face; reading wants a generous x-height; a poster headline may be strange.
- One family is enough. Two if they do clearly different jobs. Never three.
- The system font is a decision when speed and long use matter, and a gap when nobody thought about it.
- Do not reach for the faces of the moment. If you have used it in the last three projects, look further.
- Big type: tighter tracking and leading (-0.02 to -0.035em, 1.0 to 1.1). Small type: none, 1.45. `text-wrap: balance` on headings, `pretty` on paragraphs.
- Check the licence and self-host.

## 6. Colour
- Start from the subject, not from a mood. What colour is this thing in the world?
- `bin/palette.mjs` gives readable tokens in light and dark from one colour. Its notes tell you when a brand colour had to move, or sits too close to the red of errors.
- One accent for actions. A second strong colour only if it carries information.
- Dark is not inverted light: surfaces get lighter as they come closer, the accent gets lighter and calmer, shadows give way to edges.

## 7. Composition
- Align to the few edges that matter. Unequal columns read as intent, equal ones as a template.
- Group by distance before you reach for a border, a border before a card, a card before a shadow. Never a card in a card.
- The size of a thing is a claim about its importance. Check every claim.
- Change rhythm between sections. The same block three times is a list: make it a list.

## The look you must not make by accident
Each of these can be right once, chosen for a reason. Several together say "nobody decided":
purple to blue gradients · gradient text · glass cards everywhere · a pill badge over a centred headline over two buttons · three equal cards with an icon in a tinted square · small tracked capitals over each heading · 01 / 02 / 03 · one accented word in the headline · cream paper with a serif and terracotta · near-black with one neon accent · emoji as icons · a coloured stripe on the left of a card · sections that fade up on scroll · invented testimonials and round statistics.

## From a screenshot or a sketch
1. Describe it first: grid and gutters, type sizes and their ratio, spacing rhythm, colours with their jobs, density, corners, depth.
2. Sort into *keep* (the qualities that made the user pick it), *change* (what belongs to someone else's brand or subject) and *missing* (states, dark, phone, keyboard).
3. Build from your description with the project's own components, then compare the two pictures side by side at the same size.
A wireframe fixes order and priority, not pixel sizes. Ask before you move something it states clearly.
