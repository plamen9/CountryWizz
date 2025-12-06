from __future__ import annotations

import json
from typing import List, Dict

_BASE_JSON = r"""
[
  {"name": "Qatar Airways", "country": "Qatar", "logo": "https://upload.wikimedia.org/wikipedia/en/9/9e/Qatar_Airways_Logo.svg"},
  {"name": "Singapore Airlines", "country": "Singapore", "logo": "https://upload.wikimedia.org/wikipedia/en/7/72/Singapore_Airlines_Logo.svg"},
  {"name": "Cathay Pacific Airways", "country": "Hong Kong", "logo": "https://upload.wikimedia.org/wikipedia/en/5/5a/Cathay_Pacific_Logo.svg"},
  {"name": "Emirates", "country": "United Arab Emirates", "logo": "https://upload.wikimedia.org/wikipedia/commons/0/0d/Emirates_logo.svg"},
  {"name": "ANA All Nippon Airways", "country": "Japan", "logo": "https://upload.wikimedia.org/wikipedia/commons/1/10/ANA_logo.svg"},
  {"name": "Turkish Airlines", "country": "Turkey", "logo": "https://upload.wikimedia.org/wikipedia/commons/2/2f/Turkish_Airlines_Logo.svg"},
  {"name": "Korean Air", "country": "South Korea", "logo": "https://upload.wikimedia.org/wikipedia/en/4/4a/Korean_Air_logo.svg"},
  {"name": "Air France", "country": "France", "logo": "https://upload.wikimedia.org/wikipedia/commons/e/e8/Air_France_Logo.svg"},
  {"name": "Japan Airlines", "country": "Japan", "logo": "https://upload.wikimedia.org/wikipedia/en/6/6d/JAL_logo.svg"},
  {"name": "Hainan Airlines", "country": "China", "logo": "https://upload.wikimedia.org/wikipedia/en/8/8c/Hainan_Airlines_logo.svg"},
  {"name": "Swiss International Air Lines", "country": "Switzerland", "logo": "https://upload.wikimedia.org/wikipedia/en/8/80/Swiss_International_Air_Lines_Logo_2010.svg"},
  {"name": "EVA Air", "country": "Taiwan", "logo": "https://upload.wikimedia.org/wikipedia/en/e/e4/EVA_Air_logo.svg"},
  {"name": "British Airways", "country": "United Kingdom", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0f/British_Airways_Logo.svg"},
  {"name": "Qantas Airways", "country": "Australia", "logo": "https://upload.wikimedia.org/wikipedia/en/d/d9/Qantas_Logo.svg"},
  {"name": "Lufthansa", "country": "Germany", "logo": "https://upload.wikimedia.org/wikipedia/commons/7/70/Lufthansa_Logo_2018.svg"},
  {"name": "Virgin Atlantic", "country": "United Kingdom", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0f/Virgin_Atlantic_logo.svg"},
  {"name": "Saudia", "country": "Saudi Arabia", "logo": "https://upload.wikimedia.org/wikipedia/commons/b/b8/Saudia_Logo.svg"},
  {"name": "STARLUX Airlines", "country": "Taiwan", "logo": "https://upload.wikimedia.org/wikipedia/en/4/4a/STARLUX_Airlines_logo.svg"},
  {"name": "Air Canada", "country": "Canada", "logo": "https://upload.wikimedia.org/wikipedia/commons/c/c7/Air_Canada_Logo.svg"},
  {"name": "Iberia", "country": "Spain", "logo": "https://upload.wikimedia.org/wikipedia/en/5/57/Iberia_logo.svg"},
  {"name": "KLM Royal Dutch Airlines", "country": "Netherlands", "logo": "https://upload.wikimedia.org/wikipedia/en/f/fd/KLM.svg"},
  {"name": "Delta Air Lines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/commons/0/02/Delta_Air_Lines_Logo_2015.svg"},
  {"name": "Austrian Airlines", "country": "Austria", "logo": "https://upload.wikimedia.org/wikipedia/en/8/84/Austrian_Airlines_Logo.svg"},
  {"name": "Air New Zealand", "country": "New Zealand", "logo": "https://upload.wikimedia.org/wikipedia/en/f/f5/Air_New_Zealand_Logo.svg"},
  {"name": "Finnair", "country": "Finland", "logo": "https://upload.wikimedia.org/wikipedia/en/2/29/Finnair_logo.svg"},
  {"name": "Etihad Airways", "country": "United Arab Emirates", "logo": "https://upload.wikimedia.org/wikipedia/en/3/3d/Etihad_Airways_Logo.svg"},
  {"name": "Malaysia Airlines", "country": "Malaysia", "logo": "https://upload.wikimedia.org/wikipedia/en/b/b2/Malaysia_Airlines_logo.svg"},
  {"name": "AirAsia", "country": "Malaysia", "logo": "https://upload.wikimedia.org/wikipedia/en/9/9c/AirAsia_New_Logo.svg"},
  {"name": "Thai Airways", "country": "Thailand", "logo": "https://upload.wikimedia.org/wikipedia/en/8/8b/Thai_Airways_Logo.svg"},
  {"name": "Scoot", "country": "Singapore", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7e/Scoot_logo.svg"},
  {"name": "Fiji Airways", "country": "Fiji", "logo": "https://upload.wikimedia.org/wikipedia/en/e/e0/Fiji_Airways_Logo.svg"},
  {"name": "Bangkok Airways", "country": "Thailand", "logo": "https://upload.wikimedia.org/wikipedia/en/5/53/Bangkok_Airways_logo.svg"},
  {"name": "China Southern Airlines", "country": "China", "logo": "https://upload.wikimedia.org/wikipedia/en/b/b0/China_Southern_Airlines_logo.svg"},
  {"name": "Virgin Australia", "country": "Australia", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7f/Virgin_Australia_Logo.svg"},
  {"name": "Gulf Air", "country": "Bahrain", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0c/Gulf_Air_Logo.svg"},
  {"name": "Air Astana", "country": "Kazakhstan", "logo": "https://upload.wikimedia.org/wikipedia/en/1/1a/Air_Astana_logo.svg"},
  {"name": "China Airlines", "country": "Taiwan", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0b/China_Airlines_Logo.svg"},
  {"name": "Ethiopian Airlines", "country": "Ethiopia", "logo": "https://upload.wikimedia.org/wikipedia/en/f/fa/Ethiopian_Airlines_Logo.svg"},
  {"name": "IndiGo", "country": "India", "logo": "https://upload.wikimedia.org/wikipedia/en/6/62/IndiGo_Logo.svg"},
  {"name": "Eurowings", "country": "Germany", "logo": "https://upload.wikimedia.org/wikipedia/en/f/fc/Eurowings_Logo_2015.svg"},
  {"name": "Asiana Airlines", "country": "South Korea", "logo": "https://upload.wikimedia.org/wikipedia/en/a/ab/Asiana_Airlines_logo.svg"},
  {"name": "Vueling Airlines", "country": "Spain", "logo": "https://upload.wikimedia.org/wikipedia/en/8/83/Vueling_Airlines_logo.svg"},
  {"name": "LATAM", "country": "Chile", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0d/LATAM_logo.svg"},
  {"name": "Porter Airlines", "country": "Canada", "logo": "https://upload.wikimedia.org/wikipedia/en/e/e3/Porter_Airlines_Logo.svg"},
  {"name": "Volotea", "country": "Spain", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7c/Volotea_logo.svg"},
  {"name": "Garuda Indonesia", "country": "Indonesia", "logo": "https://upload.wikimedia.org/wikipedia/en/5/50/Garuda_Indonesia_logo.svg"},
  {"name": "Aegean Airlines", "country": "Greece", "logo": "https://upload.wikimedia.org/wikipedia/en/9/94/Aegean_Airlines_Logo.svg"},
  {"name": "Oman Air", "country": "Oman", "logo": "https://upload.wikimedia.org/wikipedia/en/9/95/Oman_Air_Logo.svg"},
  {"name": "Transavia France", "country": "France", "logo": "https://upload.wikimedia.org/wikipedia/en/4/46/Transavia_logo.svg"},
  {"name": "Azerbaijan Airlines", "country": "Azerbaijan", "logo": "https://upload.wikimedia.org/wikipedia/en/8/84/Azerbaijan_Airlines_logo.svg"},
  {"name": "United Airlines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/commons/7/7e/United_Airlines_Logo_2019.svg"},
  {"name": "jetBlue Airways", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/3/32/JetBlue_Airways_logo.svg"},
  {"name": "Iberia Express", "country": "Spain", "logo": "https://upload.wikimedia.org/wikipedia/en/3/32/Iberia_Express_logo.svg"},
  {"name": "Aer Lingus", "country": "Ireland", "logo": "https://upload.wikimedia.org/wikipedia/en/3/3a/Aer_Lingus_Logo.svg"},
  {"name": "LOT Polish", "country": "Poland", "logo": "https://upload.wikimedia.org/wikipedia/en/3/36/LOT_Polish_Airlines_logo.svg"},
  {"name": "Hong Kong Airlines", "country": "Hong Kong", "logo": "https://upload.wikimedia.org/wikipedia/en/5/52/Hong_Kong_Airlines_logo.svg"},
  {"name": "ITA Airways", "country": "Italy", "logo": "https://upload.wikimedia.org/wikipedia/en/a/a0/ITA_Airways_logo.svg"},
  {"name": "Flynas", "country": "Saudi Arabia", "logo": "https://upload.wikimedia.org/wikipedia/en/4/49/Flynas_logo.svg"},
  {"name": "EasyJet", "country": "United Kingdom", "logo": "https://upload.wikimedia.org/wikipedia/en/5/5a/EasyJet_logo.svg"},
  {"name": "Air Transat", "country": "Canada", "logo": "https://upload.wikimedia.org/wikipedia/en/2/25/Air_Transat_logo.svg"},
  {"name": "Ryanair", "country": "Ireland", "logo": "https://upload.wikimedia.org/wikipedia/commons/4/4e/Ryanair_Logo.png"},
  {"name": "Vietnam Airlines", "country": "Vietnam", "logo": "https://upload.wikimedia.org/wikipedia/en/2/23/Vietnam_Airlines_logo.svg"},
  {"name": "Air Mauritius", "country": "Mauritius", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0c/Air_Mauritius_logo.svg"},
  {"name": "RwandAir", "country": "Rwanda", "logo": "https://upload.wikimedia.org/wikipedia/en/4/47/RwandAir_Logo.svg"},
  {"name": "TAP Portugal", "country": "Portugal", "logo": "https://upload.wikimedia.org/wikipedia/en/a/ae/TAP_Portugal_Logo.svg"},
  {"name": "Jet2.com", "country": "United Kingdom", "logo": "https://upload.wikimedia.org/wikipedia/en/4/44/Jet2_logo.svg"},
  {"name": "South African Airways", "country": "South Africa", "logo": "https://upload.wikimedia.org/wikipedia/en/9/9c/South_African_Airways_logo.svg"},
  {"name": "Egyptair", "country": "Egypt", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0c/Egyptair_logo.svg"},
  {"name": "Alaska Airlines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7c/Alaska_Airlines_Logo.svg"},
  {"name": "Royal Air Maroc", "country": "Morocco", "logo": "https://upload.wikimedia.org/wikipedia/en/e/e5/Royal_Air_Maroc_logo.svg"},
  {"name": "Azul Brazilian", "country": "Brazil", "logo": "https://upload.wikimedia.org/wikipedia/en/8/80/Azul_Lineas_Aereas_Brasileiras_logo.svg"},
  {"name": "HK Express", "country": "Hong Kong", "logo": "https://upload.wikimedia.org/wikipedia/en/1/13/HK_Express_logo.svg"},
  {"name": "Breeze Airways", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/6/6e/Breeze_Airways_logo.svg"},
  {"name": "flyDubai", "country": "United Arab Emirates", "logo": "https://upload.wikimedia.org/wikipedia/en/8/8a/Flydubai-logo.svg"},
  {"name": "WestJet", "country": "Canada", "logo": "https://upload.wikimedia.org/wikipedia/en/a/ab/WestJet_logo.svg"},
  {"name": "Southwest Airlines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/3/3b/Southwest_Airlines_logo.svg"},
  {"name": "airBaltic", "country": "Latvia", "logo": "https://upload.wikimedia.org/wikipedia/en/2/24/AirBaltic_logo.svg"},
  {"name": "TUI Airways", "country": "United Kingdom", "logo": "https://upload.wikimedia.org/wikipedia/en/4/4e/TUI_logo.svg"},
  {"name": "SunExpress", "country": "Turkey", "logo": "https://upload.wikimedia.org/wikipedia/en/8/80/SunExpress_logo.svg"},
  {"name": "SAS Scandinavian", "country": "Sweden/Denmark/Norway", "logo": "https://upload.wikimedia.org/wikipedia/en/2/20/SAS_logo.svg"},
  {"name": "JetSMART Airlines", "country": "Chile", "logo": "https://upload.wikimedia.org/wikipedia/en/b/b0/JetSMART_logo.svg"},
  {"name": "Air Dolomiti", "country": "Italy", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7e/Air_Dolomiti_logo.svg"},
  {"name": "American Airlines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7f/American_Airlines_logo_2013.svg"},
  {"name": "Air India", "country": "India", "logo": "https://upload.wikimedia.org/wikipedia/en/1/1a/Air_India_Logo.svg"},
  {"name": "Royal Brunei Airlines", "country": "Brunei", "logo": "https://upload.wikimedia.org/wikipedia/en/7/7c/Royal_Brunei_Airlines_logo.svg"},
  {"name": "SKY Airline", "country": "Chile", "logo": "https://upload.wikimedia.org/wikipedia/en/3/3f/SKY_airlines_logo.svg"},
  {"name": "FlyArystan", "country": "Kazakhstan", "logo": "https://upload.wikimedia.org/wikipedia/en/0/07/FlyArystan_logo.svg"},
  {"name": "Jetstar Airways", "country": "Australia", "logo": "https://upload.wikimedia.org/wikipedia/en/5/55/Jetstar_Logo.svg"},
  {"name": "Kenya Airways", "country": "Kenya", "logo": "https://upload.wikimedia.org/wikipedia/en/0/0d/Kenya_Airways.svg"},
  {"name": "Allegiant Air", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/3/3d/Allegiant_Air_logo.svg"},
  {"name": "Sun Country Airlines", "country": "United States", "logo": "https://upload.wikimedia.org/wikipedia/en/2/2e/Sun_Country_Air_Logo.svg"},
  {"name": "StarFlyer", "country": "Japan", "logo": "https://upload.wikimedia.org/wikipedia/en/6/6c/StarFlyer_logo.svg"},
  {"name": "Jetstar Asia", "country": "Singapore", "logo": "https://upload.wikimedia.org/wikipedia/en/6/60/Jetstar_Asia_logo.svg"},
  {"name": "Air Canada rouge", "country": "Canada", "logo": "https://upload.wikimedia.org/wikipedia/en/9/9f/Air_Canada_Rouge_logo.svg"}
]
"""

CURATED_AIRLINES: List[Dict[str, str]] = json.loads(_BASE_JSON)
CURATED_AIRLINES.extend([
    {"name": "Wizz Air", "country": "Hungary", "logo": "https://upload.wikimedia.org/wikipedia/commons/8/80/Wizz_Air_logo.svg"},
    {"name": "Bulgaria Air", "country": "Bulgaria", "logo": "https://upload.wikimedia.org/wikipedia/en/f/f0/Bulgaria_Air_logo.svg"},
    {"name": "Air Serbia", "country": "Serbia", "logo": "https://upload.wikimedia.org/wikipedia/en/a/a7/Air_Serbia_logo.svg"}
])

COUNTRY_OVERRIDES = {
    "Sweden/Denmark/Norway": "Sweden",
}

# Normalize entries (strip whitespace) for downstream scripts.
for entry in CURATED_AIRLINES:
    entry["name"] = entry["name"].strip()
    country = entry["country"].strip()
    entry["country"] = COUNTRY_OVERRIDES.get(country, country)
    entry["logo"] = entry["logo"].strip()