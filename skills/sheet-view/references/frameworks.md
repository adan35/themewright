# Using `<sheet-view>` in a framework

Two things are the same everywhere:

- `workbook` and `save` are **properties**, not attributes. Objects and functions written as attributes arrive as text.
- The element keeps its own state. Give it a workbook when a document opens; do not feed every change back in.
- **Bind `save` to the document it belongs to**: `saveFor(doc.id)`, which returns a function that already knows its id. When the user switches documents, the last change of the old one is saved while the new one is opening. A `save` that looks up "the current id" at that moment writes it into the wrong document.

Contents: [React 19](#react-19) · [React 18 and older](#react-18-and-older) · [Next.js and other SSR](#nextjs-and-other-ssr) · [React, single parts](#react-single-parts) · [Vue and Nuxt](#vue-and-nuxt) · [Svelte](#svelte) · [Angular](#angular) · [Desktop and mobile shells](#desktop-and-mobile-shells) · [Not a web app](#not-a-web-app)

## React 19

```tsx
import { useMemo } from 'react'
import type { SheetViewElement, Workbook } from './vendor/sheet-view/sheet-view.js'
import './vendor/sheet-view/sheet-view.js'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sheet-view': React.DetailedHTMLProps<React.HTMLAttributes<SheetViewElement>, SheetViewElement> & {
        workbook?: object
        save?: (wb: Workbook) => void | Promise<void>
        theme?: 'light' | 'dark' | 'auto'
        readOnly?: boolean
        hide?: string
      }
    }
  }
}

export function OrderSheet({ order, dark }: { order: Order; dark: boolean }) {
  // Only another order is another workbook: a new object on each render would reset the sheet.
  const workbook = useMemo(() => toWorkbook(order), [order.id])
  return (
    <sheet-view
      key={order.id}
      save={(wb) => storeOrder(order.id, wb)}
      workbook={workbook}
      theme={dark ? 'dark' : 'light'}
      style={{ height: '70vh' }}
    />
  )
}
```

## React 18 and older

React 18 turns unknown props into attributes, so set the properties through a ref:

```jsx
export function Sheet({ id, workbook, save, theme = 'auto', style }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    ref.current.save = save
    ref.current.workbook = workbook
    // Only another document is another workbook, and it keeps the save it was opened with.
  }, [id])
  return <sheet-view key={id} ref={ref} theme={theme} style={style} />
}
```

## Next.js and other SSR

Importing the file on a server is safe (it defines nothing there). Put the component in a `'use client'` file. The server sends an empty `<sheet-view>` box, so give it a height in CSS to avoid a jump.

Set `workbook` and `save` through a ref, as in the [React 18](#react-18-and-older) example, also with React 19. React does not set properties on elements that came from the server: with the props version the sheet stays empty after a reload and never saves. `dynamic(..., { ssr: false })` works too.

## React, single parts

`component/src/ui` is the React source: `SheetGrid`, `SheetRibbon`, `SheetTabs`, `ColumnFilterPanel`, `ColorButton`, `Menu`, `Dialog`, `Toaster`. To build another layout from them, copy `component/src` into the app and:

1. Install `lucide-react`, `zustand` and `fflate`, and use Tailwind CSS 4 with `component/src/styles.css` as the entry (`@source './ui'`).
2. Wrap the parts in a host. It owns menus, dialogs, toasts and the row height:

```tsx
const root = useRef<HTMLDivElement>(null)
const [host, setHost] = useState<Host>()
useLayoutEffect(() => setHost(createHost(root.current!)), [])
return (
  <div ref={root} className="sheet-root" data-theme="light">
    {host && (
      <HostProvider value={host}>
        <SheetGrid sheet={sheet} selection={selection} onSelect={setSelection} onEdit={edit} label="Orders" />
        <MenuHost /><DialogHost /><Toaster />
      </HostProvider>
    )}
  </div>
)
```

`SheetView.tsx` shows how every part is connected. Prefer the element unless the layout really differs: copied source does not get later fixes.

## Vue and Nuxt

Tell the compiler about the tag, then bind with `.prop`:

```js
// vite.config.js  (Nuxt: vue.compilerOptions.isCustomElement in nuxt.config)
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'sheet-view' } } })
```

```vue
<script setup>
import { ref } from 'vue'
import './vendor/sheet-view/sheet-view.js'
defineProps(['doc', 'dark'])
const dirty = ref(false)
const saveFor = (id) => (wb) => store(id, wb)   // store: your app's own function
</script>
<template>
  <sheet-view :key="doc.id" :save.prop="saveFor(doc.id)" :workbook.prop="doc.workbook"
    :theme="dark ? 'dark' : 'light'" style="height: 70vh" @sheet-change="dirty = true" />
</template>
```

Reactive objects are fine as input: the element copies what it gets. If you keep the workbook from `sheet-change` and bind it back, it must be in a `shallowRef`. A deep `ref` wraps it in a new object, which the element takes for another document: undo and focus are lost on every edit.

## Svelte

```svelte
<script>
  import './vendor/sheet-view/sheet-view.js'
  let { doc, dark } = $props()
  const saveFor = (id) => (wb) => store(id, wb)
</script>
{#key doc.id}
  <sheet-view save={saveFor(doc.id)} workbook={doc.workbook}
    theme={dark ? 'dark' : 'light'} style="height: 70vh"></sheet-view>
{/key}
```

In SvelteKit, import the file in `onMount` or leave it as is: the import is safe on the server.

## Angular

```ts
import './vendor/sheet-view/sheet-view.js'

@Component({
  selector: 'app-sheet',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<sheet-view [save]="save" [workbook]="workbook" [attr.theme]="dark ? 'dark' : 'light'"
    (sheet-change)="dirty = true" style="height: 70vh"></sheet-view>`,
})
```

Set `save` and `workbook` together when a document opens (`this.save = saveFor(doc.id)`), and put `@for (d of [doc]; track d.id)` around the element so that each document gets its own.

## Desktop and mobile shells

Electron, Tauri and Capacitor run it like any page. Two points:

- Read and write files with the shell's own API and pass bytes: `openXlsx(uint8Array)`, `new Uint8Array(await sheet.toXlsx().arrayBuffer())`. Write to a temporary file and rename it, so a crash never leaves half a workbook.
- Call `await sheet.flush()` in the window's close handler. If it returns `false`, keep the window open.

## Not a web app

Flutter, SwiftUI, Compose and WPF can show the element in a web view, which gives the exact view. To draw it natively, use `design-spec.md` for the look and `component/src/engine` for the behaviour: those files have no UI code and their tests in `component/test` can be ported with them.
