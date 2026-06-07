# StillHere (Legacy Agent) UI Specification

## 1. Design Philosophy & Aesthetic

The StillHere application is a "quiet place to check in with yourself," serving a dual purpose as a daily mood tracker/journal and a legacy management system. The design language emphasizes **calmness, empathy, and safety**.

- **Atmosphere:** Soft, organic, and grounded. Avoids harsh lines or overly "techy" interfaces.
- **Textures:** Utilizes "paper-wash" gradients, floral overlays, and soft radial light sources to create a physical, tactile feel.
- **Feedback:** Fluid and reassuring. Micro-interactions should feel gentle, with transitions relying on smooth opacities and subtle scaling.

## 2. Global Colors & Theming

The color palette is warm, low-contrast, and inviting, primarily utilizing off-whites, warm inks, and soft purples.

### Core Variables
- **Background (`--background`):** `#fbf2e7` (Warm, creamy off-white)
- **Foreground (`--foreground`):** `#111c27` (Deep dark slate/ink for high readability)
- **Ink (`--ink`):** `#101b25` (Primary text color)
- **Muted Text (`--muted`):** `#56616c` (Secondary text color)
- **Brand Purple (`--purple`):** `#8751b5` (Used for links, active states, and highlights)
- **Purple Line (`--purple-line`):** `rgba(157, 106, 201, 0.66)`

### Semantic/Mood Colors
Used in the check-in and dashboard areas to represent emotional states or distinct entities:
- **Calm:** Soft Purples (e.g., `#8a69df`)
- **Hopeful:** Soft Pinks/Rose (e.g., `#e75896`)
- **Tired:** Warm Oranges/Amber (e.g., `#ef9e20`)
- **Grateful:** Soft Greens (e.g., `#6aa139`)
- **Action/Primary:** Soft vibrant violet gradient (`#a68bf7` to `#7d61ec`)

## 3. Typography

- **Primary/Body Font (`var(--font-inter)`):** Sans-serif (Inter, Arial, Helvetica). Clean, highly legible, used for UI elements, buttons, and paragraphs.
- **Display/Brand Font (`var(--font-display)`):** Serif (Georgia, serif). Used for the brand title (`StillHere`), primary greetings, and large headings to evoke a sense of journaling, literature, and timelessness.
- **Weights:** 
  - Regular (400) / Medium (500) for body text.
  - Semi-Bold (600) / Bold (700) for headings and active components.

## 4. UI Libraries & Tech Stack

- **Framework:** React 19 + Next.js 16 (App Router).
- **Styling:** Tailwind CSS v4 (using CSS native `@theme inline` variables inside `globals.css` instead of the traditional `tailwind.config.ts`).
- **Icons:** `lucide-react` for scalable, consistent vector icons.
- **Custom Assets:** SVG and PNG assets (floral patterns, brand logos) placed in `/public/assets/`.

## 5. Layout Preferences

- **Mobile-First App Feel:** Since the product centers around daily check-ins and voice inputs, layouts should prioritize a mobile-app constraint (max-width `~430px` for core interactive areas) even on desktop, centered with a soft background artboard.
- **Bottom Navigation:** The core application uses a Bottom Navigation Bar (`/home`, `/journal`, `/profile`) layered above the content, styled with `backdrop-filter` or solid white with a soft top-shadow.
- **Modals over Navigation:** Voice-journaling and immersive tasks should appear as full-screen modals or overlay panels covering the bottom nav to maintain focus.
- **Whitespace:** High use of padding and margin. Elements should breathe, enhancing the "calm" atmosphere.

## 6. UI Components & Patterns

### Buttons
- **Primary Actions:** Pill-shaped (`border-radius: 999px`), employing soft gradients (e.g., violet gradient) and drop shadows (`box-shadow: 0 13px 25px rgba(111, 81, 219, 0.3)`).
- **Secondary Actions (e.g., OAuth, Email login):** Solid white or semi-transparent backgrounds with subtle borders and inset box-shadows.
- **Hover/Focus States:** Subtle upward translation (`transform: translateY(-1px)`), slight increase in shadow depth, and focus rings using `outline: none` relying on custom borders/shadows for accessibility.

### Cards & Panels
- **Container Style:** Uses `backdrop-filter: blur(18px)`, white backgrounds with `0.9` opacity, rounded corners (`border-radius: 18px`), and soft, large-spread shadows (`box-shadow: 0 20px 46px rgba(70, 61, 110, 0.08)`).
- **Borders:** Very thin, semi-transparent borders (`1px solid rgba(226, 220, 241, 0.52)`) to give a subtle glassmorphic, elevated feel.

### Voice/Listening UI (Journaling)
- **Immersive View:** Minimal UI elements. Should display primarily a "Listening..." indicator with dynamic, fluid visualizers (e.g., a pulsating waveform or shifting gradient blob matching the user's voice).
- **No Text Input First:** Prioritize microphone usage over typing, as defined in the user flow.

### Tagging & Mentions
- **Entities/Assets:** Displayed in `#blue` text (e.g., `#3b82f6` or similar), clickable to open the relevant legacy-plan context such as `/profile/plan#assets`.
- **Routines/Social:** Displayed in `#green` text (e.g., `#22c55e` or similar), optionally accompanied by icons (⏰, ✉️), opening a parameter confirmation card for automated tasks.

## 7. Motion & Transitions

- **Transitions:** Smooth, standard curves (e.g., `ease` or `ease-out`, typically `160ms` to `300ms` duration).
- **Content Loading:** Prefer soft fade-ins over abrupt renders.
- **Interactions:** Use scaling (button presses, mood selection) to provide tactile feedback without overwhelming the user.
