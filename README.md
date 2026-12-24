# Timer no fuffa

Timer minimale per dividere la pratica musicale in blocchi brevi, uno per esercizio. Pensato per bambini e ragazzi dai 5 ai 15 anni, ma va bene per chiunque.

Online: https://timer-no-fuffa.vercel.app

## Come si usa

1. In alto scegli cosa vedere durante il blocco: **Essenziale** (un cerchio che respira lento, nessuna cifra), **Cerchio** o **Barra** (il tempo che si svuota).
2. Scegli la durata con i sassi (1, 2, 3, 5, 10 minuti) e ritoccala con − e + (10 secondi, 30 secondi, 1 minuto).
3. Premi play. A fine blocco suona un breve motivo e lo schermo diventa color grano. "Ripeti" riparte con la stessa durata.

L'app ricorda l'ultima durata e la vista scelta. Dopo la prima apertura funziona anche senza rete e si può aggiungere alla schermata Home.

## Scelte di progetto

- Durante il blocco niente animazioni improvvise e niente cifre che cambiano nelle viste Essenziale e Cerchio: chi impara un esercizio rende meno quando deve seguire altri stimoli.
- Il segnale di fine è melodico e diverso da un metronomo, suonato due volte e poi silenzio.
- Niente punti, premi o serie di giorni: il timer divide il tempo, non lo misura.

## Sviluppo

```sh
npm install
npm run dev      # server locale
npm run build    # versione di produzione in dist/
```

È una pagina unica (`index.html`) con stile e script inclusi. In `public/` ci sono caratteri (Fredoka, licenza OFL), icone, manifest e service worker.
