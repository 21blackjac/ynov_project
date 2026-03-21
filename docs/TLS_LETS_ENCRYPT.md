# Let’s Encrypt — procédure complète (HTTP-01)

## Objectif

Remplacer le certificat **auto-signé** par un certificat **Let’s Encrypt** pour que le navigateur affiche une connexion **sécurisée** (autorité reconnue).

## Checklist avant de commencer

| Étape | Détail |
|--------|--------|
| **DNS** | `ytechspace.duckdns.org` → enregistrement **A** vers l’**IP publique** du serveur (pas une IP locale). |
| **Ports** | **80** et **443** ouverts (pare-feu VM + pare-feu cloud / box). Le **80** sert à la validation ACME. |
| **Stack** | `frontend` tourne avec `nginx/default.conf` actuel (port 80 = challenge + redirection HTTPS). |

## Étape 1 — Préparer les dossiers et démarrer nginx

Sur le **serveur Linux** (VM), à la racine du projet :

```bash
cd /chemin/vers/ynov_project
mkdir -p acme-webroot certs
```

**Première installation sans certificats :** nginx refuse de démarrer s’il n’y a pas de PEM dans `./certs`. Générez un jeu temporaire (auto-signé) puis remplacez par Let’s Encrypt :

```bash
chmod +x scripts/gen-selfsigned-cert-ytechspace.sh   # si besoin
./scripts/gen-selfsigned-cert-ytechspace.sh            # crée ./certs/fullchain.pem et privkey.pem
```

Puis :

```bash
docker compose up -d
```

Vérifiez depuis l’extérieur : `http://ytechspace.duckdns.org/.well-known/acme-challenge/` peut répondre 404 (normal sans fichier) ; l’important est que le **port 80** atteigne bien **nginx** (pas un autre service).

## Étape 2 — Émettre le certificat (recommandé : Docker Certbot)

Les scripts utilisent le service `certbot` du `docker-compose.yml` (profil **`tls`**).

```bash
chmod +x scripts/letsencrypt-certonly.sh
export LE_EMAIL="votre@email.com"    # utilisé par Let’s Encrypt (alertes d’expiration)
# optionnel : export LE_DOMAIN="ytechspace.duckdns.org"
./scripts/letsencrypt-certonly.sh
```

Ne pas lancer avec **`sudo ./scripts/...`** seul : `sudo` n’embarque pas `LE_EMAIL` → utiliser **`./scripts/letsencrypt-certonly.sh`** (utilisateur dans le groupe `docker`), ou **`sudo -E ./scripts/letsencrypt-certonly.sh`**.

Le script enchaîne : `certbot certonly --webroot` → copie de `fullchain.pem` / `privkey.pem` dans **`./certs`** → `docker compose restart frontend`.

### Commande manuelle équivalente

```bash
docker compose --profile tls run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d ytechspace.duckdns.org \
  --email votre@email.com \
  --agree-tos \
  --no-eff-email \
  --non-interactive

docker compose --profile tls run --rm --entrypoint sh certbot -c \
  "cp /etc/letsencrypt/live/ytechspace.duckdns.org/fullchain.pem /nginx-certs/ && \
   cp /etc/letsencrypt/live/ytechspace.duckdns.org/privkey.pem /nginx-certs/"

docker compose restart frontend
```

## Étape 3 — Vérifier

Ouvrir **`https://ytechspace.duckdns.org`** : plus d’avertissement lié au certificat (sauf cache HSTS / ancien cert — essayer navigation privée).

### Tester le fichier `ping` (souvent mal compris sur mobile)

- **Nom de domaine exact** : **`ytechspace`**`.duckdns.org` (avec un **`y`** au début).
- Le site envoie **HSTS** : Chrome peut **forcer HTTPS** même si tu tapes `http://`. Avant la mise à jour nginx, l’URL `https://…/.well-known/acme-challenge/ping` tombait dans la SPA (page boutique) au lieu du texte `ok`. La config sert maintenant aussi ce chemin en **443**.
- **Let’s Encrypt** valide en **`http://` sur le port 80** ; ce n’est pas le même chemin que le navigateur mobile peut afficher après upgrade HTTPS.

Pour forcer du HTTP pur depuis un PC : `curl -sS http://ytechspace.duckdns.org/.well-known/acme-challenge/ping`

## Renouvellement (~90 jours)

```bash
chmod +x scripts/letsencrypt-renew.sh
./scripts/letsencrypt-renew.sh
```

`certbot renew` ne renouvelle que lorsque c’est nécessaire ; le script recopie les PEM et redémarre **frontend**.

**Serveur secondaire (PEM copiés depuis une autre machine)** : le volume Docker `certbot_etc` ne contient pas `/etc/letsencrypt/live/…` sur cette machine → le script **ne peut pas** recopier après `renew` (message explicite, plus d’erreur `cp`). Dans ce cas : renouveler sur le serveur où Certbot a été exécuté, **recopier** `fullchain.pem` / `privkey.pem` dans `./certs`, puis `docker compose restart frontend`. Ou lancer **une fois** `./scripts/letsencrypt-certonly.sh` sur ce serveur si le port 80 public y est OK.

**Cron (exemple 2× / semaine) :**

```cron
0 3 * * 1,4 cd /chemin/vers/ynov_project && ./scripts/letsencrypt-renew.sh >> /var/log/letsencrypt-renew.log 2>&1
```

## Alternative : Certbot installé sur l’hôte (sans image Docker)

```bash
sudo apt update && sudo apt install -y certbot
sudo certbot certonly --webroot \
  -w "$(pwd)/acme-webroot" \
  -d ytechspace.duckdns.org \
  --email votre@email.com \
  --agree-tos

sudo cp /etc/letsencrypt/live/ytechspace.duckdns.org/fullchain.pem ./certs/fullchain.pem
sudo cp /etc/letsencrypt/live/ytechspace.duckdns.org/privkey.pem ./certs/privkey.pem
sudo chown "$USER:$USER" ./certs/*.pem   # si besoin
docker compose restart frontend
```

Pour le renouvellement : `sudo certbot renew` puis les deux `cp` + `docker compose restart frontend`.

## Dépannage : `Failed to resolve 'acme-v02.api.letsencrypt.org'`

Let’s Encrypt est joignable en HTTPS sur ce nom. Si Certbot (souvent **dans Docker**) affiche **`NameResolutionError`** / **`Try again`** :

1. **Sur l’hôte**, vérifier la résolution DNS :
   ```bash
   getent hosts acme-v02.api.letsencrypt.org
   ```
   Si ça échoue aussi, corriger le réseau de la VM (`/etc/resolv.conf`, pare-feu sortant UDP/TCP 53, ou DNS du fournisseur).

2. **Docker seulement** : les conteneurs utilisent parfois un résolveur qui ne répond pas. Le `docker-compose.yml` du projet définit **`dns: 8.8.8.8` et `1.1.1.1`** pour le service **`certbot`** — faire un `git pull` puis relancer `./scripts/letsencrypt-certonly.sh`.

3. **Contourner Docker pour ACME** : installer Certbot sur l’hôte et utiliser **`./scripts/letsencrypt-certonly-host.sh`** (résolution = celle du système, souvent OK quand le conteneur échoue).

4. **Docker global** (option admin) : dans `/etc/docker/daemon.json` :
   ```json
   { "dns": ["8.8.8.8", "1.1.1.1"] }
   ```
   puis `sudo systemctl restart docker`.

## Si le port 80 n’est pas disponible

Utiliser le défi **DNS-01** (ex. plugin **DuckDNS** pour Certbot) : pas besoin du 80, configuration plus longue (token API DuckDNS).

## Rappel

- **Auto-signé** : chiffrement OK, navigateur **non sécurisé**.
- **Let’s Encrypt** : même fichiers `fullchain.pem` / `privkey.pem` dans **`./certs`**, mais signés par une CA reconnue.
