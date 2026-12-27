"""Données d'exemple, datées par rapport au jour où elles sont créées.

`npm run seed` vide les tables et les remplit dans une seule transaction, sans
supprimer le fichier : la commande marche aussi quand l'application tourne.
"""

import random
from calendar import monthrange
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, delete, insert, inspect

from . import rules
from .db import activities, contacts, deals, metadata, organizations, write

# nom, secteur, domaine, notes
ORGANIZATIONS = [
    ("Laiterie du Vercors", "Agroalimentaire", "laiterie-vercors", "Coopérative laitière, deux sites de production. Décisions prises en comité le premier lundi du mois."),
    ("Clinique des Tilleuls", "Santé", "clinique-tilleuls", "Clinique privée de 120 lits. Le service informatique valide chaque projet."),
    ("Cabinet Morvan", "Conseil", "cabinet-morvan", "Cabinet de conseil en ressources humaines, 25 personnes."),
    ("Transports Delmas", "Transport", "transports-delmas", "Flotte de 80 véhicules en Occitanie. Préfère les échanges par téléphone."),
    ("Métallerie Garnier", "Industrie", "metallerie-garnier", "Client depuis plusieurs années, ateliers à Lyon et à Saint-Étienne."),
    ("Nuage Logiciel", "Logiciel", "nuage-logiciel", "Éditeur de logiciels, contrat cloud renouvelé chaque année."),
    ("Bâti Rhône", "BTP", "bati-rhone", "Entreprise générale du bâtiment. Budget fixé en début d’année."),
    ("Maison Castel", "Distribution", "maison-castel", "Quinze boutiques et un site marchand à moderniser."),
    ("Laboratoires Sévigné", "Santé", "labos-sevigne", "Analyses médicales. Exigences fortes sur la protection des données."),
    ("Assurial Conseil", "Conseil", "assurial-conseil", "Courtier en assurances. Premier contact pris lors d’un salon, interlocuteur à trouver."),
    ("Épicerie Lambert", "Distribution", "epicerie-lambert", "Épicerie fine, vente en ligne et trois magasins."),
    ("Fret Atlantique", "Transport", "fret-atlantique", "Transport maritime et routier au départ de Nantes."),
]  # fmt: skip

LEAD, QUALIFIED, CUSTOMER = "lead", "qualified", "customer"

# organisation (ou None), prénom, nom, poste, statut ; le premier de chaque organisation est son contact principal
CONTACTS = [
    (0, "Hugo", "Ferrand", "Responsable qualité", CUSTOMER),
    (0, "Élise", "Marchand", "Directrice de production", QUALIFIED),
    (0, "Karim", "Bouzid", "Responsable logistique", LEAD),
    (1, "Nora", "Benali", "Directrice administrative", CUSTOMER),
    (1, "Philippe", "Aubert", "Responsable informatique", CUSTOMER),
    (1, "Camille", "Roche", "Cadre de santé", QUALIFIED),
    (1, "Lucie", "Perrin", "Assistante de direction", LEAD),
    (2, "Anne", "Morvan", "Gérante", CUSTOMER),
    (2, "Thomas", "Giraud", "Consultant senior", QUALIFIED),
    (2, "Sarah", "Lemoine", "Office manager", LEAD),
    (3, "Julie", "Delmas", "Directrice générale", QUALIFIED),
    (3, "Bruno", "Cazal", "Chef de parc", QUALIFIED),
    (3, "Océane", "Vidal", "Responsable des plannings", LEAD),
    (4, "Paul", "Garnier", "Président", CUSTOMER),
    (4, "Sophie", "Charpentier", "Directrice financière", CUSTOMER),
    (4, "Mehdi", "Rahmani", "Chef d’atelier", QUALIFIED),
    (4, "Claire", "Fontaine", "Acheteuse", QUALIFIED),
    (4, "Antoine", "Besson", "Responsable maintenance", LEAD),
    (5, "Marc", "Tessier", "Directeur des achats", CUSTOMER),
    (5, "Inès", "Carpentier", "Directrice technique", QUALIFIED),
    (5, "Romain", "Leclerc", "Chef de produit", LEAD),
    (6, "Claire", "Dumas", "Directrice des travaux", CUSTOMER),
    (6, "Olivier", "Blanc", "Conducteur de travaux", QUALIFIED),
    (6, "Émilie", "Faure", "Comptable", LEAD),
    (7, "Inès", "Castel", "Directrice générale", CUSTOMER),
    (7, "Vincent", "Moreau", "Responsable du site marchand", QUALIFIED),
    (7, "Léna", "Guérin", "Responsable des stocks", LEAD),
    (7, "Damien", "Roux", "Responsable des boutiques", LEAD),
    (8, "Omar", "Sévigné", "Directeur", CUSTOMER),
    (8, "Pauline", "Noël", "Responsable qualité", QUALIFIED),
    (8, "Julien", "Maillard", "Technicien principal", LEAD),
    (10, "Léa", "Lambert", "Gérante", CUSTOMER),
    (10, "Quentin", "Dubois", "Responsable des commandes", CUSTOMER),
    (10, "Manon", "Lefèvre", "Chargée de communication", LEAD),
    (11, "Yann", "Le Goff", "Directeur d’exploitation", CUSTOMER),
    (11, "Gaëlle", "Kermadec", "Responsable des tournées", QUALIFIED),
    (None, "Samir", "Haddad", "Consultant indépendant", LEAD),
    (None, "Béatrice", "Colin", "Architecte", LEAD),
    (None, "Éric", "Vasseur", None, LEAD),
    (None, "Nadia", "Ferreira", "Responsable des achats", LEAD),
]  # fmt: skip

# étape, nom, organisation, contact dans l'organisation, valeur, clôture en jours depuis aujourd'hui, probabilité choisie
OPEN_DEALS = [
    ("new", "Étiquetage des produits", 0, 0, 14_200, -10, None),
    ("new", "Portail patients", 1, 1, 64_000, 94, None),
    ("new", "Formation des équipes", 2, 0, 6_800, 38, None),
    ("new", "Suivi de flotte", 3, 0, 27_500, 68, None),
    ("new", "Audit des ateliers", 4, 2, 18_000, 55, None),
    ("new", "Extension du contrat cloud", 5, 1, 22_000, 109, None),
    ("qualified", "Planification de chantier", 6, 0, 72_500, 59, None),
    ("qualified", "Contrat d’assistance", 2, 0, 9_600, -4, 40),
    ("qualified", "Gestion des stocks", 7, 0, 48_000, 40, None),
    ("qualified", "Application chauffeurs", 3, 1, 19_400, 24, None),
    ("qualified", "Dossiers partagés", 8, 0, 38_900, 73, None),
    ("qualified", "Traçabilité des lots", 0, 1, 33_000, 64, None),
    ("proposal", "Refonte du site marchand", 7, 0, 56_000, 31, None),
    ("proposal", "Maintenance des lignes", 4, 0, 41_500, -7, None),
    ("proposal", "Gestion des devis", 6, 0, 24_800, 17, None),
    ("proposal", "Paie et plannings", 1, 0, 35_000, 38, None),
    ("proposal", "Migration des données", 9, None, 17_250, 23, None),
    ("negotiation", "Équipement du site de Lyon", 4, 0, 120_000, 24, None),
    ("negotiation", "Plateforme de commandes", 10, 0, 68_000, -13, None),
    ("negotiation", "Licences annuelles", 5, 0, 45_000, 8, None),
    ("negotiation", "Suivi des livraisons", 11, 0, 29_900, 17, 90),
]  # fmt: skip

# nom, organisation, contact dans l'organisation, valeur ; de la plus récente à la plus ancienne
WON_DEALS = [
    ("Assistance multisite", 10, 0, 38_500),
    ("Tableaux de gestion", 9, None, 47_000),
    ("Gestion des tournées", 11, 0, 31_400),
    ("Contrôle qualité", 0, 0, 52_000),
    ("Accès des intervenants", 6, 0, 21_600),
    ("Suivi des analyses", 8, 0, 36_800),
    ("Audit de sécurité", 5, 0, 15_500),
    ("Prise de rendez-vous", 1, 0, 42_000),
    ("Catalogue en ligne", 7, 0, 19_000),
    ("Gestion des outillages", 4, 0, 28_500),
    ("Diagnostic initial", 2, 0, 12_000),
    ("Réseau des boutiques", 7, 1, 33_700),
    ("Messagerie interne", 1, 1, 8_900),
    ("Contrôle des accès", 4, 1, 26_400),
    ("Sauvegarde des données", 8, 1, 14_300),
    ("Reprise de l’historique", 6, 1, 9_750),
    ("Équipement mobile", 3, 1, 24_600),
    ("Support prioritaire", 5, 0, 18_000),
    ("Vente à emporter", 10, 1, 11_200),
    ("Modernisation du parc", 4, 0, 61_000),
    ("Formation continue", 2, 1, 5_400),
    ("Gestion des visites", 1, 0, 22_800),
    ("Suivi du froid", 0, 1, 44_500),
    ("Dossier du personnel", 11, 0, 13_900),
    ("Caisse connectée", 10, 0, 27_300),
]  # fmt: skip

# Affaires gagnées par mois, du mois courant au plus ancien des douze.
WON_PER_MONTH = (2, 1, 3, 2, 0, 3, 4, 2, 1, 3, 1, 3)

# nom, organisation, contact dans l'organisation, valeur, clôture en jours, dernière étape avant Perdu
LOST_DEALS = [
    ("Pointage mobile", 6, 1, 26_000, -47, "proposal"),
    ("Refonte de l’intranet", 9, None, 58_000, -83, "negotiation"),
    ("Archivage numérique", 2, 1, 8_400, -165, "qualified"),
    ("Bornes d’accueil", 1, 2, 31_000, -244, "proposal"),
]  # fmt: skip

# jours depuis aujourd'hui, type, texte, nom de l'affaire, ou numéro du contact seul
FOLLOW_UPS = [
    (-14, "call", "Rappeler pour la signature", "Plateforme de commandes"),
    (-11, "email", "Envoyer la fiche technique", "Étiquetage des produits"),
    (-8, "call", "Confirmer le budget de maintenance", "Maintenance des lignes"),
    (-6, "note", "Préparer la démonstration", "Gestion des stocks"),
    (-4, "email", "Relancer sur le contrat", "Contrat d’assistance"),
    (-1, "call", "Prendre des nouvelles du projet", 36),
    (0, "call", "Valider les conditions de paiement", "Équipement du site de Lyon"),
    (0, "email", "Envoyer le devis corrigé", "Gestion des devis"),
    (1, "call", "Faire le point avec les achats", "Licences annuelles"),
    (1, "email", "Transmettre les références clients", "Paie et plannings"),
    (2, "note", "Relire la proposition", "Refonte du site marchand"),
    (6, "call", "Fixer la date de livraison", "Suivi des livraisons"),
    (6, "email", "Demander le nombre de véhicules", "Suivi de flotte"),
    (7, "call", "Présenter l’offre au directeur", "Application chauffeurs"),
    (14, "call", "Organiser une visite de chantier", "Planification de chantier"),
    (16, "email", "Envoyer le calendrier de formation", "Formation des équipes"),
    (21, "note", "Vérifier les besoins du laboratoire", "Dossiers partagés"),
]  # fmt: skip

DONE_FOLLOW_UPS = 8
ACTIVITY_COUNT = 220

TEXTS = {
    "call": [
        "Appel de découverte, besoin confirmé",
        "Point téléphonique sur le calendrier du projet",
        "Appel avec le service achats, réponse attendue sous peu",
        "Échange sur le budget, montant jugé raisonnable",
        "Questions sur la reprise des données existantes",
        "Appel court, le client rappellera après sa réunion",
        "Accord de principe donné par téléphone",
        "Discussion sur les délais de mise en service",
    ],
    "email": [
        "Présentation de l’offre envoyée",
        "Proposition envoyée avec deux options de prix",
        "Demande de précisions sur les modules",
        "Compte rendu de réunion envoyé",
        "Références clients transmises",
        "Réponse aux questions techniques envoyée",
        "Planning prévisionnel partagé",
        "Documentation envoyée à l’équipe",
    ],
    "note": [
        "Le client souhaite démarrer rapidement",
        "Un concurrent est aussi consulté",
        "La décision sera prise en comité de direction",
        "Budget validé pour le prochain trimestre",
        "Prévoir une démonstration sur site",
        "Interlocuteur très intéressé par le suivi en temps réel",
        "Contrat actuel à échéance dans six mois",
        "L’équipe demande une formation de deux jours",
    ],
}


def _ascii(text: str) -> str:
    table = str.maketrans("éèêëàâîïôöûüçÉ", "eeeeaaiioouucE")
    return text.translate(table).lower().replace(" ", "").replace("’", "")


class _Builder:
    """Prépare les lignes en mémoire ; le hasard ne dépend que de la date."""

    def __init__(self, today: date):
        self.today = today
        self.yesterday = today - timedelta(days=1)
        self.random = random.Random(today.toordinal())
        self.deals: list[dict] = []
        self.activities: list[dict] = []
        self.contact_ids: dict[int | None, list[int]] = {}
        self.contact_created: dict[int, date] = {}

    def at(self, day: date) -> datetime:
        """Un moment de la journée de travail, heure locale, jamais dans le futur."""
        moment = time(self.random.randint(9, 17), self.random.choice(range(0, 60, 5)))
        return datetime.combine(min(day, self.yesterday), moment).astimezone(UTC)

    def ago(self, low: int, high: int) -> date:
        return self.today - timedelta(days=self.random.randint(low, high))

    def organization_rows(self) -> list[dict]:
        rows = []
        for number, (name, industry, domain, notes) in enumerate(ORGANIZATIONS, start=1):
            created = self.at(self.today - timedelta(days=560 - number))
            rows.append(
                {
                    "id": number,
                    "name": name,
                    "industry": industry,
                    "website": f"https://www.{domain}.example",
                    "notes": notes,
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def contact_rows(self) -> list[dict]:
        rows = []
        for number, (org, first, last, job, status) in enumerate(CONTACTS, start=1):
            self.contact_ids.setdefault(org, []).append(number)
            domain = "courriel" if org is None else ORGANIZATIONS[org][2]
            day = self.today - timedelta(days=540 - number if org is not None else 60 + number)
            self.contact_created[number] = day
            created = self.at(day)
            rows.append(
                {
                    "id": number,
                    "first_name": first,
                    "last_name": last,
                    "job_title": job,
                    "status": status,
                    "email": f"{_ascii(first)}.{_ascii(last)}@{domain}.example",
                    # 01 99 00 est réservé aux numéros fictifs.
                    "phone": f"01 99 00 {number:02d} {self.random.randint(10, 99)}",
                    "organization_id": None if org is None else org + 1,
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def add_activity(self, kind, text, day, deal=None, contact_id=None, **extra) -> None:
        moment = self.at(day)
        self.activities.append(
            {
                "type": kind,
                "description": text,
                "deal_id": deal["id"] if deal else None,
                "contact_id": deal["contact_id"] if deal else contact_id,
                "from_stage": None,
                "to_stage": None,
                "occurred_at": moment,
                "follow_up_date": None,
                "follow_up_done": False,
                "created_at": moment,
                "updated_at": moment,
                **extra,
            }
        )

    def add_deal(self, name, org, contact, value, close: date, path, last_move: date, prob) -> None:
        """Ajoute l'affaire et une entrée par étape franchie, en remontant le temps."""
        stage = path[-1]
        days = [last_move]
        for _ in path[2:]:
            days.append(days[-1] - timedelta(days=self.random.randint(6, 18)))
        created_day = days[-1] - timedelta(days=self.random.randint(4, 14))
        if len(path) == 1:
            created_day = last_move
        contact_id = None if contact is None else self.contact_ids[org][contact]
        created = self.at(created_day)
        deal = {
            "id": len(self.deals) + 1,
            "name": name,
            "organization_id": org + 1,
            "contact_id": contact_id,
            "stage": stage,
            "value_cents": value * 100,
            "probability": rules.USUAL_PROBABILITY[stage] if prob is None else prob,
            "close_date": close,
            "position": sum(1 for d in self.deals if d["stage"] == stage),
            "created_at": created,
            "updated_at": self.at(last_move),
        }
        self.deals.append(deal)
        for day, before, after in zip(reversed(days), path, path[1:], strict=False):
            text = rules.stage_change_text(before, after)
            self.add_activity("stage_change", text, day, deal, from_stage=before, to_stage=after)

    def won_dates(self) -> list[date]:
        """Dates de clôture des affaires gagnées, jamais après aujourd'hui."""
        dates = []
        for month, count in zip(
            reversed(rules.last_months(self.today)), WON_PER_MONTH, strict=True
        ):
            year, number = map(int, month.split("-"))
            last_day = monthrange(year, number)[1]
            if (year, number) == (self.today.year, self.today.month):
                last_day = self.today.day
            days = sorted((self.random.randint(1, last_day) for _ in range(count)), reverse=True)
            dates.extend(date(year, number, day) for day in days)
        return dates

    def deal_rows(self) -> list[dict]:
        for stage, name, org, contact, value, close, prob in OPEN_DEALS:
            path = rules.OPEN_STAGES[: rules.OPEN_STAGES.index(stage) + 1]
            close_date = self.today + timedelta(days=close)
            self.add_deal(name, org, contact, value, close_date, path, self.ago(16, 40), prob)
        for number, (deal, close_date) in enumerate(zip(WON_DEALS, self.won_dates(), strict=True)):
            # Une affaire sur deux passe directement de Qualifié à Négociation.
            path = ["new", "qualified", "proposal", "negotiation", "won"]
            if number % 2:
                path.remove("proposal")
            self.add_deal(*deal, close_date, path, close_date, None)
        for name, org, contact, value, close, last_stage in LOST_DEALS:
            path = [*rules.OPEN_STAGES[: rules.OPEN_STAGES.index(last_stage) + 1], "lost"]
            close_date = self.today + timedelta(days=close)
            self.add_deal(name, org, contact, value, close_date, path, close_date, None)
        return self.deals

    def activity_rows(self) -> list[dict]:
        by_name = {deal["name"]: deal for deal in self.deals}
        for offset, kind, text, target in FOLLOW_UPS:
            due = self.today + timedelta(days=offset)
            day = min(due, self.today) - timedelta(days=self.random.randint(1, 6))
            # Le nom d'une affaire, ou le rang d'un contact dans CONTACTS.
            deal = by_name[target] if isinstance(target, str) else None
            contact_id = target + 1 if isinstance(target, int) else None
            self.add_activity(kind, text, day, deal, contact_id, follow_up_date=due)
        for number in range(ACTIVITY_COUNT - len(self.activities)):
            kind = self.random.choices(["call", "email", "note"], weights=[4, 4, 3])[0]
            text = self.random.choice(TEXTS[kind])
            extra = {}
            if number % 4 == 3:  # une sur quatre concerne un contact, sans affaire
                contact_id = self.random.randint(1, len(CONTACTS))
                age = min((self.today - self.contact_created[contact_id]).days, 330)
                deal, day = None, self.ago(2, age)
            else:
                contact_id = None
                deal = self.deals[number % len(self.deals)]
                start = deal["created_at"].astimezone().date()
                end = min(deal["updated_at"].astimezone().date(), self.yesterday)
                day = start + timedelta(days=self.random.randint(0, max((end - start).days, 1)))
            if number < DONE_FOLLOW_UPS:
                due = min(day + timedelta(days=self.random.randint(2, 6)), self.yesterday)
                extra = {"follow_up_date": due, "follow_up_done": True}
            self.add_activity(kind, text, day, deal, contact_id, **extra)
        self.activities.sort(key=lambda a: a["occurred_at"])
        return [{"id": number, **row} for number, row in enumerate(self.activities, start=1)]


def fill(conn: Connection, today: date) -> None:
    """Vide les tables et remet les données d'exemple."""
    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))
    builder = _Builder(today)
    conn.execute(insert(organizations), builder.organization_rows())
    conn.execute(insert(contacts), builder.contact_rows())
    conn.execute(insert(deals), builder.deal_rows())
    conn.execute(insert(activities), builder.activity_rows())


def prepare_database(today: date | None = None) -> None:
    """Au démarrage : crée et remplit la base seulement si ses tables n'existent pas."""
    with write() as conn:
        if not inspect(conn).has_table(organizations.name):
            metadata.create_all(conn)
            fill(conn, today or rules.local_today())


def reseed(today: date | None = None) -> None:
    with write() as conn:
        metadata.create_all(conn)
        fill(conn, today or rules.local_today())


if __name__ == "__main__":
    reseed()
    print("Les données d’exemple sont en place. Rechargez la page si l’application est ouverte.")
