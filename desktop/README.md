# Officials desktop app (Windows)

A window around your live Officials website. Nothing is stored in the app itself.

1. Open `config.json` and put your real website address in `url`.
2. In PowerShell, inside this folder:

```
npm install
npm start        # try it
npm run dist     # builds the installer into the dist folder
```

The installer is `dist\Officials Setup 1.0.0.exe`. Windows may show a "unknown publisher" warning until you buy a code-signing certificate.
For Mac or Linux builds, run the build on that system and change `--win` in the `dist` script.
