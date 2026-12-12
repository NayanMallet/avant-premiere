// Applique le thème enregistré avant le premier rendu : sans ce script, la page
// s'affiche d'abord en sombre (valeur de index.html) puis bascule une fois Vue
// chargé, et le logo change de version sous les yeux. Script externe et non en
// ligne pour rester dans la CSP (script-src 'self').
try {
  if (localStorage.getItem("avp-theme") === "clair") {
    document.documentElement.dataset.theme = "clair";
  }
} catch {
  // Stockage indisponible : le thème sombre par défaut reste.
}
