# Screens: what each must answer

Every screen answers *where am I, what matters now, what can I do* in that order. Contents: [Dashboard](#dashboard) · [List and detail](#list-and-detail) · [Form and settings](#form-and-settings) · [Onboarding](#onboarding) · [Sign-in](#sign-in) · [Checkout](#checkout) · [Search](#search) · [Landing page](#landing-page) · [Pricing](#pricing) · [Empty, loading, error](#empty-loading-error) · [Phone](#phone)

## Dashboard
- **Answers:** is everything all right, and if not, what do I do about it?
- **Layout:** the exceptions first (three late orders, not "orders: 1,204"), then one main chart that takes two thirds, then the list people act on. Figures share one line, without a box each.
- A number needs a comparison ("12% above last Monday") and a way in. A number nobody acts on goes.
- Say when it was updated. Update in place; nothing jumps.
- **Usual mistake:** four equal cards, each with an icon and a green arrow, over a chart nobody reads.

## List and detail
- **Answers:** which one, and then everything about it without losing my place.
- **Layout:** side by side above ~1000px (list 320 to 420px), one after the other below. The address changes with the selection, Back returns to the same scroll position.
- Row: name first, the deciding fact at the right edge, at most two lines. Actions appear on hover *and* focus, and live in the detail for touch.
- Arrow keys move, Enter opens. Selected is stronger than hovered.
- Filters show what they do: count, removable chips, "Clear all". Zero results names the filter to loosen.
- For many columns see `themewright/references/data-screens.md`.

## Form and settings
- **Answers:** what do you need from me, and did it work?
- One column. Labels above. Group by the user's topic, not by your database. Ask for less.
- Defaults that are right for most. Explain a consequence beside the control, not in a tooltip.
- Check on leaving a field, clear the message the moment it is fixed, name the fix ("Use the format 2026-12-31").
- A switch applies at once; a checkbox waits for Save. Never both on one page. Unsaved changes pin a bar that counts them.
- Dangerous things live at the end, apart, and say exactly what is lost.

## Onboarding
- **Answers:** how do I get to the first good moment?
- Work out that moment (first invoice sent, not "profile completed") and remove every step before it that can wait.
- Start inside the product with sample data clearly marked as such, not with a slideshow. One question for each step; Back keeps the answers; Skip is real.
- Celebrate once, at the end, briefly.

## Sign-in
- One field at a time only if the answer changes what comes next. Otherwise email and password together, so password managers work: `autocomplete="username"`, `"current-password"`, `"new-password"`, `"one-time-code"`.
- Allow paste. A button to show the password. Errors do not say which of the two was wrong, and do not clear the email.
- Remember which method they used last time and say so.
- This is a good place for the signature. There is nothing else on the screen.

## Checkout
- **Answers:** what do I pay, when does it arrive, is this safe?
- The full price with tax and delivery before the first field. No surprise at the end.
- No menu, no second offer. Guest first. Address lookup, and a way around it. The numeric keypad for cards.
- The button says the amount: "Pay €48.00". Pressed once, it keeps its width, shows progress and cannot be pressed twice.
- After an error everything typed is still there and says what to try next.

## Search
- Results while typing (wait ~150ms), arrows and Enter, the matching part marked by weight.
- Before typing: recent searches. No result: say what was searched, offer the nearest thing.
- Old results stay until new ones arrive; never flash an empty list.

## Landing page
- **Answers:** what is it, is it for me, does it work, what now? In the visitor's words.
- The top shows the real product doing the real thing, large. If the product can be tried in the page, that beats every picture of it.
- Headline: the outcome with a concrete noun and verb. Read it to a stranger; if they ask "so what does it do?", rewrite.
- One main action, repeated where a reader is convinced, always with the same words.
- Order by the visitor's doubts: how it works, proof that is real, what it costs, what could go wrong. Each section has its own layout because it has its own job.
- No proof yet? Say what is true: who makes it, since when, the source, a demo.
- Fast: text visible in the first second, media sized in advance, no layout shift.

## Pricing
- **Answers:** which one is mine, and what will the bill say?
- Rows compared, not adjectives. Same order of facts in each plan, differences marked, the price for the period really billed.
- Recommend one with a reason ("Most teams under 20 start here"), not with a glow.
- Say what happens at the limit, how to cancel, whether tax is included.

## Empty, loading, error
| State | Say | Offer |
|---|---|---|
| First time | what will be here, in one line | the action that fills it |
| Nothing found | what was searched or filtered | clear the filter |
| All done | that it is done, plainly | nothing |
| Loading | nothing for 200ms, then the shape of what comes | Cancel if it can take over 10s |
| Error | what failed, that their work is safe (if it is) | Try again, or the next best way |
| No permission | who can grant it | ask them |
| Offline | what still works, what waits | |

Never blame ("invalid input"), never joke in an error, never show a code alone.

## Phone
- The main action in reach of a thumb, 44px targets, 8px between them.
- `100dvh`, `env(safe-area-inset-*)`, fields at 16px so iOS does not zoom, the right `inputmode`, and the focused field above the keyboard.
- A bottom sheet instead of a centred dialog; it follows the finger.
- Hover adds nothing that touch cannot reach.
- A wide table becomes a list with the two deciding facts, or scrolls inside its own box with an edge that shows there is more.
