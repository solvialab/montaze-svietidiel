# Flash of Light — statická webstránka

Toto je obyčajná statická stránka. Nepotrebuje Node.js, npm ani build.

## Najjednoduchšie spustenie

Dvojklikom otvor `index.html` v prehliadači.

## Odporúčaný lokálny náhľad

Ak máš Python, v tomto priečinku spusti:

```powershell
python -m http.server 8080
```

Potom otvor `http://localhost:8080`.

## Súbory

- `index.html` — obsah stránky
- `en.html` — anglická verzia stránky
- `privacy-sk.html` a `privacy-en.html` — informácie o súkromí a cookies
- `styles.css` — dizajn, responzivita a animácie
- `script.js` — svetelný loader, sticky menu, formulár, galéria, scroll animácie a 3D pohyb
- `assets/` — fotografie, video, lokálne fonty, favicon a social-preview obrázok

Na bežný hosting stačí nahrať všetky `.html` súbory, `styles.css`, `script.js` a celý priečinok `assets`.

## Formulár

Dopyt z formulára sa odosiela cez [FormSubmit](https://formsubmit.co) na `info@montaze-svietidiel.eu`.
Prvé odoslanie z webu pošle do tejto schránky aktivačný e-mail; kým sa v ňom neklikne na **Activate Form**, dopyty sa nedoručujú.
FormSubmit niekedy odpovedá aj desiatky sekúnd: po 8 s formulár ukáže, že odosielanie trvá dlhšie, a po 45 s to vzdá.
Ak odoslanie zlyhá, návštevník dostane odkaz na predvyplnený e-mail.
