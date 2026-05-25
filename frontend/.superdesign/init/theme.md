# Theme

The project uses vanilla global CSS. There is no Tailwind config and no theme provider.

## `src/index.css`

```css
html,body {
    padding: 0;
    margin: 0;
}


#root {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
}

.player-wrapper {
    display: flex;
    flex-direction: column;
    justify-content: center;
    width: 600px;
}

#player-container {
    width: 600px;
    height: 400px;
    background-color: #000;
}


.form {
    display: flex;
    flex-direction: column;
    padding: 20px 0;
}

.form input:not([type="checkbox"]) {
    width: 490px;
    max-width: 100%;
}

.form-item {
    margin-bottom: 5px;
    label {
        width: 100px;
        display: inline-flex;
    }
}
```

## Tokens Observed

- Background: browser default white
- Player surface: `#000`
- Layout width: `600px`
- Player size: `600px` by `400px`
- Form input width: `490px`
- Spacing: form vertical padding `20px`, form item bottom margin `5px`
