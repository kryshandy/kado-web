import { useState } from 'react'
import { Link } from 'react-router'

const API = 'https://VOTRE-ADRESSE-KADO/api/partner/v1'

const VENTE = {
  cURL: `curl -X POST ${API}/sales \\
  -H "Authorization: Bearer $KADO_CLE" \\
  -H "Content-Type: application/json" \\
  -d '{"reference":"C3-20261219-871","amount":16300,"occurredAt":"2026-12-19T14:02:00"}'`,
  PHP: `$ch = curl_init('${API}/sales');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT => 3,            // ne jamais faire attendre la caisse
  CURLOPT_HTTPHEADER => [
    'Authorization: Bearer ' . getenv('KADO_CLE'),
    'Content-Type: application/json',
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'reference' => $ticket->numero,
    'amount'    => $ticket->total,
  ]),
]);
$reponse = json_decode(curl_exec($ch), true);
if (!empty($reponse['qr'])) {
    imprimerQr($reponse['qr'], $reponse['printText']);
} else {
    mettreEnFile($ticket);         // à renvoyer plus tard
}`,
  Python: `import os, requests

def envoyer(ticket):
    try:
        r = requests.post(
            "${API}/sales",
            json={"reference": ticket.numero, "amount": ticket.total},
            headers={"Authorization": f"Bearer {os.environ['KADO_CLE']}"},
            timeout=3,             # ne jamais faire attendre la caisse
        )
    except requests.RequestException:
        return mettre_en_file(ticket)
    if r.status_code >= 500:
        return mettre_en_file(ticket)
    vente = r.json()
    if vente.get("qr"):
        imprimer_qr(vente["qr"], vente["printText"])`,
  'C#': `var http = new HttpClient { Timeout = TimeSpan.FromSeconds(3) };
http.DefaultRequestHeaders.Authorization =
    new("Bearer", Environment.GetEnvironmentVariable("KADO_CLE"));
try {
    var r = await http.PostAsJsonAsync("${API}/sales",
        new { reference = ticket.Numero, amount = ticket.Total });
    var vente = await r.Content.ReadFromJsonAsync<JsonElement>();
    if (r.IsSuccessStatusCode && vente.GetProperty("qr").GetString() is { } qr)
        ImprimerQr(qr, vente.GetProperty("printText").GetString());
} catch (Exception e) when (e is HttpRequestException or TaskCanceledException) {
    MettreEnFile(ticket);
}`,
}

const REPONSE = `{
  "reference": "C3-20261219-871",
  "amount": 16300,
  "refunded": 0,
  "occurredAt": "2026-12-19T13:02:00Z",
  "status": "WAITING_CLIENT",
  "qr": "https://…/q#T2.FltPNqgs4AEhvNHb…",
  "printText": "Scannez pour gagner vos points Kado, avant le 22/12 à 14:02.",
  "client": null,
  "creditRefused": null
}`

const ADAPTER = [
  ['Votre logiciel sait appeler une adresse web (ERP, caisse en ligne, module Odoo ou ERPNext, logiciel maison)', 'Envoyez chaque vente à POST /sales, imprimez le QR reçu.'],
  ['La caisse travaille souvent sans Internet', 'Gardez les ventes dans une file et renvoyez-les, ou laissez la caisse signer ses tickets : POST /terminals.'],
  ['Le logiciel exporte un fichier, mais n’appelle rien', 'Un petit script planifié lit le fichier et l’envoie à POST /sales/import. Sans informaticien, le gérant l’envoie depuis Kado, page « Logiciel ».'],
  ['Le logiciel est totalement fermé', 'Affichez le code du magasin près des caisses : le client saisit son numéro de ticket, puis le gérant envoie les ventes du soir.'],
]

const ROUTES = [
  ['GET /status', 'Vérifier la clé, le magasin et l’heure du serveur.'],
  ['POST /sales', 'Envoyer une vente. Champs : reference, amount, occurredAt et clientCode (facultatifs).'],
  ['GET /sales?date=2026-12-19', 'Comparer la journée : nombre, total et retours reçus par Kado.'],
  ['GET /sales/{reference}', 'Relire une vente, par exemple pour réimprimer son QR.'],
  ['POST /sales/{reference}/refund', 'Signaler un retour, total ou partiel. Champs : refundReference, amount (facultatif : tout), reason.'],
  ['POST /sales/import', 'Envoyer jusqu’à 500 ventes en une fois.'],
  ['POST /clients/lookup', 'Lire le code d’un client et connaître ses cadeaux disponibles.'],
  ['POST /rewards/redeem', 'Réserver un cadeau scanné. La réponse dit quelle remise appliquer.'],
  ['POST /rewards/{id}/deliver', 'Confirmer que la remise est appliquée. Le cadeau ne peut plus resservir.'],
  ['POST /terminals', 'Enregistrer la clé publique d’une caisse qui signe ses propres tickets.'],
  ['POST /sales/signed', 'Envoyer les ventes signées pendant une coupure.'],
]

const ERREURS = [
  ['400 INVALID_INPUT', 'Un champ manque ou est mal écrit. Le détail est dans details.', 'Corriger'],
  ['401 UNAUTHENTICATED', 'Clé absente, fausse ou bloquée.', 'Demander une nouvelle clé'],
  ['403 MERCHANT_UNAVAILABLE', 'Commerce suspendu ou en attente.', 'Prévenir le gérant'],
  ['403 AMOUNT_TOO_HIGH', 'Montant au-dessus du plafond de la clé.', 'Contacter Kado'],
  ['409 REFERENCE_CONFLICT', 'Ce numéro existe déjà avec un autre montant.', 'Vérifier votre numérotation'],
  ['409 REFUND_TOO_HIGH', 'Le retour dépasse ce qui reste de la vente.', 'Vérifier le montant'],
  ['410 OFFLINE_TOO_OLD', 'La vente a plus de 3 jours.', 'Abandonner'],
  ['429 TOO_MANY_REQUESTS', 'Plus de 600 appels par minute.', 'Attendre une minute'],
  ['500 et plus, ou pas de réponse', 'Kado est indisponible.', 'Garder et renvoyer plus tard'],
]

const Code = ({ children }) => <pre className="code" tabIndex={0}><code>{children}</code></pre>
const Tableau = ({ colonnes, lignes }) => <div className="panneau tableau" tabIndex={0} role="region" aria-label={colonnes[0]}><table><thead><tr>{colonnes.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{lignes.map((l) => <tr key={l[0]}>{l.map((c, i) => <td key={i} style={{ textAlign: 'left' }}>{i ? c : <b>{c}</b>}</td>)}</tr>)}</tbody></table></div>

export default function Developpeurs() {
  const [langage, setLangage] = useState('cURL')
  return (
    <>
      <div className="accueil-haut"><header className="bande ligne entre"><Link to="/"><img src="/kado-logo-sur-vert.svg" alt="Kado, accueil" width="130" height="35" /></Link><a className="bouton clair mini" href="/api-partenaire.yaml" download>Fichier OpenAPI</a></header>
        <div className="bande pile" style={{ paddingBottom: 48 }}><h1 style={{ fontSize: 'clamp(30px, 5vw, 46px)', maxWidth: '20ch' }}>Reliez votre logiciel de caisse à Kado</h1><p style={{ maxWidth: '60ch' }}>Votre logiciel garde la facturation, le stock et l’encaissement. Après chaque ticket, il donne à Kado un numéro, un montant et une heure. Jamais la liste des articles.</p></div>
      </div>
      <main className="bande doc">
        <section className="pile"><h2>Commencer</h2>
          <ol className="pile-s" style={{ paddingLeft: 20 }}><li>Demandez à Kado un commerce d’essai : il fonctionne comme un vrai, sans toucher à vos clients.</li><li>Recevez une clé par magasin. Elle s’affiche une seule fois : rangez-la dans la configuration du serveur ou de la caisse, jamais dans une page web ni dans votre code source.</li><li>Appelez <code>GET /status</code>. Si le nom du magasin revient, tout est prêt.</li></ol>
          <Code>{`curl ${API}/status -H "Authorization: Bearer $KADO_CLE"`}</Code>
        </section>
        <section className="pile"><h2>Choisir selon votre logiciel</h2><Tableau colonnes={['Votre cas', 'Ce qu’il faut faire']} lignes={ADAPTER} /><p className="doux">Ces chemins donnent le même résultat et peuvent cohabiter dans un même magasin. Kado ne fournit pas encore de module prêt à installer pour un logiciel précis.</p></section>
        <section className="pile"><h2>Envoyer une vente</h2>
          <div className="ligne plie" role="group" aria-label="Langage">{Object.keys(VENTE).map((l) => <button key={l} type="button" aria-pressed={l === langage} className={`bouton mini ${l === langage ? '' : 'second'}`} onClick={() => setLangage(l)}>{l}</button>)}</div>
          <Code>{VENTE[langage]}</Code>
          <p>Réponse. Imprimez <code>qr</code> en bas du ticket, avec <code>printText</code> au-dessous :</p><Code>{REPONSE}</Code>
          <ul className="puces"><li><b>reference</b> : votre numéro de ticket, unique dans le magasin. Lettres, chiffres, point, tiret et souligné. S’il repart à 1 chaque jour, ajoutez la date et la caisse.</li><li><b>amount</b> : total payé, en FCFA. Les écritures 16300, « 16300.00 » et « 16 300,00 » sont acceptées.</li><li><b>occurredAt</b> : heure de l’achat. Sans fuseau, c’est l’heure du Cameroun. Absente, c’est maintenant.</li><li><b>clientCode</b> : contenu du code du client, si la caissière l’a scanné avec un lecteur 2D. Les points sont alors donnés tout de suite et il n’y a rien à imprimer. Si le code est refusé, <code>creditRefused</code> dit pourquoi et le QR reste utilisable.</li></ul>
        </section>
        <section className="pile"><h2>Quatre règles pour ne jamais gêner la caisse</h2>
          <ol className="pile-s" style={{ paddingLeft: 20 }}><li>Facturez d’abord, appelez Kado ensuite.</li><li>N’attendez pas plus de 3 secondes. Sans réponse, imprimez le ticket sans QR et gardez la vente dans une file.</li><li>Renvoyez sans crainte : le même numéro avec le même montant rend toujours la même vente, jamais deux fois des points.</li><li>Renvoyez dans les 3 jours. Ensuite la vente est refusée.</li></ol>
        </section>
        <section className="pile"><h2>Retours et annulations</h2><Code>{`POST ${API}/sales/C3-20261219-871/refund
{ "refundReference": "AV-118", "amount": 2000 }`}</Code>
          <p>Kado ne refuse jamais un retour valable, car l’argent est déjà rendu. Le champ <code>points</code> dit ce qui a changé :</p>
          <Tableau colonnes={['points', 'Sens']} lignes={[['NONE', 'Le client n’avait pas encore ses points. Son ticket suit le nouveau montant.'], ['RECALCULATED', 'Points recalculés sur ce qui reste.'], ['REMOVED', 'Points retirés.'], ['KEPT', 'Le cadeau gagné avec cet achat est déjà utilisé : les points restent.'], ['ALREADY_DONE', 'Ce retour était déjà enregistré.']]} />
        </section>
        <section className="pile"><h2>Appliquer un cadeau</h2><p>Le client montre le code de son cadeau. Envoyez-le à <code>POST /rewards/redeem</code> dans <code>rewardCode</code>.</p>
          <Code>{`{ "rewardId": "6f0c…", "status": "RESERVED",
  "reward": { "type": "PERCENT_DISCOUNT", "value": 30, "label": "30 % de réduction",
              "maxDiscountAmount": 15000, "validDays": 30 } }`}</Code>
          <p>Appliquez la remise dans votre logiciel, puis confirmez avec <code>POST /rewards/&#123;rewardId&#125;/deliver</code>. Sans confirmation, le cadeau se libère au bout de 10 minutes. Cette étape demande du réseau, pour qu’un cadeau ne serve qu’une fois.</p>
          <Tableau colonnes={['type', 'Effet']} lignes={[['PERCENT_DISCOUNT', 'value % de remise, sans dépasser maxDiscountAmount s’il existe'], ['AMOUNT_DISCOUNT', 'value FCFA de remise'], ['FREE_ITEM et GIFT', 'Lire label : article ou cadeau à remettre']]} />
        </section>
        <section className="pile"><h2>Signer sans réseau</h2><p>La caisse crée une paire de clés ECDSA P-256 et envoie une seule fois sa clé publique (point non compressé de 65 octets, en base64url) à <code>POST /terminals</code>. Ensuite elle fabrique elle-même ses QR :</p>
          <Code>{`clair     = '{"n":1284,"a":16300,"t":1797685320,"r":"C3-871"}'   // complété d'espaces jusqu'à un multiple de 32
nonce     = 12 octets aléatoires, jamais réutilisés
chiffre   = AES_256_GCM(clé = encryptionKey, nonce, clair, données associées = "KADO2|O")   // étiquette de 16 octets à la fin
corps     = "O2." + base64url( base64url_decode(deviceId) + nonce + chiffre )
signature = base64url( ECDSA_P256_SHA256("KADO|" + corps) )                  // r puis s, 64 octets
QR        = "https://VOTRE-ADRESSE-KADO/q#" + corps + "." + signature`}</Code>
          <p><code>deviceId</code> et <code>encryptionKey</code> viennent de la réponse à <code>POST /terminals</code>. Rangez <code>encryptionKey</code> et la clé privée dans le coffre du système (DPAPI sous Windows), jamais en clair dans un fichier.</p>
          <p><b>n</b> est un compteur propre à la caisse, qui augmente toujours de 1. <b>a</b> est le montant, <b>t</b> l’heure Unix en secondes, <b>r</b> votre numéro de ticket. Au retour du réseau, envoyez les jetons par 50 à <code>POST /sales/signed</code>, sous la forme <code>{'{"sales":[{"sale":"<jeton>"}]}'}</code>. Pour une même vente, choisissez ce chemin ou <code>POST /sales</code>, jamais les deux : elle compterait deux fois.</p>
        </section>
        <section className="pile"><h2>Toutes les adresses</h2><Tableau colonnes={['Adresse', 'Rôle']} lignes={ROUTES} /></section>
        <section className="pile"><h2>Erreurs</h2><Code>{'{ "error": { "code": "REFERENCE_CONFLICT", "message": "Ce numéro existe déjà avec un autre montant.", "details": null } }'}</Code><Tableau colonnes={['Code', 'Sens', 'Que faire']} lignes={ERREURS} /></section>
        <section className="pile"><h2>Avant la mise en service</h2><ul className="puces"><li>Une vente, son QR scanné, puis la même vente renvoyée : un seul gain.</li><li>Un retour partiel, puis le reste.</li><li>Internet coupé pendant une vente : le ticket sort sans attendre, la vente part ensuite.</li><li>Le total de <code>GET /sales?date=…</code> est égal au total de votre caisse.</li><li>La clé n’apparaît ni sur un ticket, ni dans un journal, ni dans un dépôt de code.</li></ul></section>
      </main>
    </>
  )
}
