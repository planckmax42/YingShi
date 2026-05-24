# Layouts

No shared layout components exist. The root render mounts `Player` directly.

## `src/index.tsx`

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import Player from "./Player";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <Player />
);
```
