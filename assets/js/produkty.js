/* Katalog produktów sklepu. Ceny w groszach, brutto. Stan po poprawkach Klientki z 28.12.2026:
   trzy pakiety, cztery umowy (bez umów ratalnych), audyt umowy.
   UWAGA: z tego samego pliku serwer (zaplecze/sklep.php) czyta cennik i sam liczy kwotę do zapłaty,
   dlatego sama lista musi pozostać poprawnym JSON-em, a w tym komentarzu nie może być nawiasów kwadratowych. */
window.SKLEP_PRODUKTY = [
  {
    "id": "pakiet-podstawowy",
    "nazwa": "Pakiet podstawowy",
    "cena": 69900,
    "typ": "pakiet",
    "zawiera": [
      "przedwstepna-umowa-sprzedazy-zawierana-z-konsumentem-lub-hodowca",
      "umowa-sprzedazy-zawierana-z-konsumentem"
    ]
  },
  {
    "id": "pakiet-rozszerzony",
    "nazwa": "Pakiet rozszerzony",
    "cena": 89900,
    "typ": "pakiet",
    "zawiera": [
      "przedwstepna-umowa-sprzedazy-zawierana-z-konsumentem-lub-hodowca",
      "umowa-sprzedazy-zawierana-z-konsumentem",
      "umowa-sprzedazy-szczeniecia-z-wadami-zawierana-z-konsumentem"
    ]
  },
  {
    "id": "pakiet-premium",
    "nazwa": "Pakiet premium",
    "cena": 129900,
    "typ": "pakiet",
    "zawiera": [
      "przedwstepna-umowa-sprzedazy-zawierana-z-konsumentem-lub-hodowca",
      "umowa-sprzedazy-zawierana-z-konsumentem",
      "umowa-sprzedazy-szczeniecia-z-wadami-zawierana-z-konsumentem",
      "umowa-sprzedazy-zawierana-z-hodowca"
    ]
  },
  {
    "id": "przedwstepna-umowa-sprzedazy-zawierana-z-konsumentem-lub-hodowca",
    "nazwa": "Przedwstępna umowa sprzedaży szczenięcia (umowa rezerwacyjna)",
    "cena": 37000,
    "typ": "umowa"
  },
  {
    "id": "umowa-sprzedazy-zawierana-z-konsumentem",
    "nazwa": "Umowa sprzedaży szczenięcia zawierana z konsumentem",
    "cena": 37000,
    "typ": "umowa"
  },
  {
    "id": "umowa-sprzedazy-szczeniecia-z-wadami-zawierana-z-konsumentem",
    "nazwa": "Umowa sprzedaży szczenięcia z wadami zawierana z konsumentem",
    "cena": 37000,
    "typ": "umowa"
  },
  {
    "id": "umowa-sprzedazy-zawierana-z-hodowca",
    "nazwa": "Umowa sprzedaży szczenięcia zawierana z innym hodowcą",
    "cena": 37000,
    "typ": "umowa"
  },
  {
    "id": "konsultacja-umowy",
    "nazwa": "Audyt własnej umowy wykorzystywanej przez hodowcę",
    "cena": 37000,
    "typ": "usluga",
    "ilosc": true
  }
];
