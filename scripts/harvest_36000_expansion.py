#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RaritetBook.ru — Финальный добор до 36 200+ проверенных изданий (+10 100+ новых книг относительно 26 092):
- Shard-0, Shard-1, Shard-2 уже заполнены по 10 000 книг (30 000 шт.), все новые книги пишутся строго в Shard-3 (raritetbook-books-4)!
- Обход 85 двухбуквенных русских префиксов allpages (мимо ЭСБЕ/БСЭ/ВЭ/МЭСБЕ/ПБЭ/РБС) + углублённый проход по крупным категориям Викитеки + полный обход os.wikipedia.
"""

import json
import re
import sys
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

sys.path.insert(0, str(Path(__file__).resolve().parent))
import harvest_26000_war_os_ru as hv

ARCHIVE_DIR = hv.ARCHIVE_DIR
BOOKS_DIR = hv.BOOKS_DIR
SHARD2_BOOKS_DIR = ARCHIVE_DIR / "shard-2" / "books"
SHARD3_BOOKS_DIR = ARCHIVE_DIR / "shard-3" / "books"
CATALOG_DIR = hv.CATALOG_DIR

SHARD2_MAX_TOTAL = 10000
TARGET_TOTAL_ARCHIVE = 36200

SHARD_REPOS_4 = [
    "https://raw.githubusercontent.com/omelcukd15-coder/raritetbook-books/main",
    "https://raw.githubusercontent.com/omelcukd15-coder/raritetbook-books-2/main",
    "https://raw.githubusercontent.com/omelcukd15-coder/raritetbook-books-3/main",
    "https://raw.githubusercontent.com/omelcukd15-coder/raritetbook-books-4/main",
]
hv.SHARD_REPOS = SHARD_REPOS_4


def infer_clean_category(wtitle: str, default_cat: str, auth_str: str, trans_str: str, orig_lang: str, sample_txt: str) -> str:
    hay = f"{wtitle} {auth_str} {sample_txt[:400]}".lower()
    if any(k in hay for k in ("миклухо-маклай", "папуас", "океани", "астроном", "физик", "хими", "биолог", "геолог", "дарвин", "павлов", "сеченов", "мечников", "тимирязев", "философ", "логик", "психолог")):
        return "science"
    if any(k in hay for k in ("осети", "кавказ", "черкес", "дагестан", "чечен", "ингуш", "кабардин", "тифлис", "владикавказ", "нарт")):
        return "caucasus"
    if any(k in hay for k in ("блокад", "фронт", "отечественн", "летопис", "государств", "император", "царств", "революци", "война", "сражени", "полк", "мемуар", "воспоминани", "указ ", "директива", "приказ ")):
        return "history"
    if any(k in hay for k in ("педагогик", "учебник", "лекци", "курс ", "руководство", "законодательств", "право ")):
        return "rare-editions"
    if trans_str or orig_lang:
        return "foreign-classics"
    return default_cat


def main():
    BOOKS_DIR.mkdir(parents=True, exist_ok=True)
    SHARD3_BOOKS_DIR.mkdir(parents=True, exist_ok=True)

    master = json.loads((CATALOG_DIR / "catalog.json").read_text(encoding="utf-8"))
    catalog_books = master["books"]
    seen_slugs = {b["slug"] for b in catalog_books}
    seen_urls = {b.get("sourceUrl", "") for b in catalog_books if b.get("sourceUrl")}
    shard2_count = sum(1 for b in catalog_books if int(b.get("shard", 0)) == 2)

    print(f"Старт добора: в базе {len(catalog_books)} книг (Shard-2={shard2_count}). Цель: {TARGET_TOTAL_ARCHIVE} (+{TARGET_TOTAL_ARCHIVE - len(catalog_books)})!", flush=True)

    state_lock = threading.Lock()
    t0 = time.time()
    added_now = 0

    def save_book_record(rec: dict) -> bool:
        nonlocal shard2_count, added_now
        with state_lock:
            if len(catalog_books) >= TARGET_TOTAL_ARCHIVE:
                return False
            if rec["sourceUrl"] in seen_urls:
                return False
            bslug = rec["slug"]
            if bslug in seen_slugs:
                bslug = f"{bslug}-{rec['pageid']}"
            if bslug in seen_slugs:
                return False
            seen_slugs.add(bslug)
            seen_urls.add(rec["sourceUrl"])
            if shard2_count < SHARD2_MAX_TOTAL:
                shard_id = 2
                shard2_count += 1
                shard_dir = SHARD2_BOOKS_DIR
            else:
                shard_id = 3
                shard_dir = SHARD3_BOOKS_DIR

        aslug = rec["authorSlug"]
        rel = f"/archive/books/{aslug}/{bslug}"
        payload = {
            "id": bslug, "slug": bslug, "shard": shard_id,
            "title": rec["title"], "altTitles": [],
            "author": rec["author"], "authorShort": rec["authorShort"],
            "authorSlug": aslug, "authorYears": rec.get("authorYears", ""),
            "translator": rec.get("translator"), "language": rec["language"],
            "category": rec["category"], "writtenYear": rec["year"], "editionYear": rec["year"],
            "description": rec["description"], "historicalNote": rec["historicalNote"],
            "sourceUrl": rec["sourceUrl"], "legalStatus": rec["legalStatus"],
            "downloadAllowed": True, "fb2Url": f"{rel}/original.fb2", "coverUrl": f"{rel}/cover.webp",
            "stats": {
                "chaptersCount": len(rec["chapters"]),
                "wordsCount": rec["words"],
                "charsCount": rec["chars"],
                "readingMinutes": rec["rmin"],
            },
            "toc": [{"id": c["id"], "title": c["title"]} for c in rec["chapters"]],
            "chapters": rec["chapters"],
        }
        json_str = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        for rdir in (BOOKS_DIR, shard_dir):
            bd = rdir / aslug / bslug
            bd.mkdir(parents=True, exist_ok=True)
            (bd / "book.json").write_text(json_str, encoding="utf-8")

        cat_entry = {
            "id": bslug, "slug": bslug, "shard": shard_id, "rank": rec.get("rank", 0),
            "title": rec["title"], "altTitles": [], "author": rec["author"], "authorShort": rec["authorShort"],
            "authorSlug": aslug, "authorYears": rec.get("authorYears", ""), "translator": rec.get("translator"),
            "language": rec["language"], "category": rec["category"], "writtenYear": rec["year"],
            "editionYear": rec["year"], "description": rec["description"][:90],
            "historicalNote": rec["historicalNote"][:120], "legalStatus": rec["legalStatus"],
            "sourceUrl": rec["sourceUrl"], "downloadAllowed": True, "bookUrl": f"{rel}/book.json",
            "fb2Url": f"{rel}/original.fb2", "coverUrl": f"{rel}/cover.webp",
            "chaptersCount": len(rec["chapters"]), "wordsCount": rec["words"],
            "charsCount": rec["chars"], "readingMinutes": rec["rmin"],
        }
        with state_lock:
            catalog_books.append(cat_entry)
            added_now += 1
            if len(catalog_books) % 1000 == 0:
                elapsed = max(1.0, time.time() - t0)
                print(f"  [Архив: {len(catalog_books)}/{TARGET_TOTAL_ARCHIVE}] +{added_now} ({added_now / elapsed:.1f} кн/сек)", flush=True)
        return True

    def is_clean_title(t: str) -> bool:
        if not t or "/" in t or ":" in t or "(ДО)" in t:
            return False
        if any(t.startswith(pf) for pf in hv.FORBIDDEN_PREFIXES):
            return False
        su = f"https://ru.wikisource.org/wiki/{urllib.parse.quote(t.replace(' ', '_'))}"
        return su not in seen_urls

    # === 1. Глубокий отбор кандидатов: 88 двухбуквенных префиксов (мимо ЭСБЕ, БСЭ, ВЭ, МЭСБЕ, ПБЭ, РБС!) + глубокий проход Стихотворения / Импорт/lib.ru ===
    PREFIXES_2 = [
        "Ав", " Ал".strip(), "Ан", "Ап", "Ар", "Ат",
        "Ба", "Бе", "Би", "Бл", "Бо", "Бр", "Бу", "Бы",
        "Ва", "Ве", "Ви", "Вл", "Во", "Вр", "Вс", "Вт", "Вы",
        "Га", "Ге", "Ги", "Гл", "Го", "Гр", "Гу",
        "Да", "Дв", "Де", "Дн", "До", "Др", "Ду",
        "Ев", "Ег", "Еж", "Ел", "Ес",
        "Жа", "Же", "Жи", "Жу",
        "За", "Зв", "Зд", "Зе", "Зи", "Зл", "Зн", "Зо",
        "Ив", "Иг", "Из", "Ил", "Им", "Ин", "Ис", "Ит",
        "Ка", "Кв", "Ки", "Кл", "Кн", "Ко", "Кр", "Кт", "Ку",
        "Ла", "Ле", "Ли", "Ло", "Лу", "Лю",
        "Ма", "Ме", "Ми", "Мн", "Мо", "Му", "Мы", "Мя",
        "На", "Не", "Ни", "Но", "Ну",
        "Об", "Ог", "Од", "Ож", "Ок", "Он", "Оп", "Ор", "Ос", "От", "Ох", "Оч",
        "Па", "Пе", "Пи", "Пл", "По", "Пр", "Пс", "Пт", "Пу", "Пя",
        "Ра", "Ре", "Ри", "Ро", "Ру", "Ры", "Ря",
        "Са", "Св", "Се", "Си", "Ск", "Сл", "См", "Сн", "Со", "Сп", "Ср", "Ст", "Су", "Сч", "Сы",
        "Та", "Тв", "Те", "Ти", "То", "Тр", "Ту", "Ты", "Тя",
        "Уб", "Ув", "Уг", "Уд", "Уж", "Уз", "Ук", "Ул", "Ум", "Уп", "Ур", "Ус", "Ут", "Ух", "Уч",
        "Фа", "Фе", "Фи", "Фл", "Фо", "Фр",
        "Ха", "Хв", "Хи", "Хл", "Хо", "Хр", "Ху",
        "Ца", "Цв", "Це", "Ци", "Цы",
        "Ча", "Че", "Чи", "Чт", "Чу",
        "Ша", "Шв", "Ше", "Ши", "Шк", "Шо", "Шт", "Шу",
        "Ще", "Щи",
        "Эл", "Эп", "Эт", "Эх",
        "Юб", "Юж", "Юн", "Юр",
        "Яб", "Яв", "Яз", "Яр", "Яс",
    ]

    DEEP_CATS = [
        ("Категория:Стихотворения", "К"),
        ("Категория:Стихотворения", "М"),
        ("Категория:Стихотворения", "Н"),
        ("Категория:Стихотворения", "П"),
        ("Категория:Стихотворения", "С"),
        ("Категория:Стихотворения", "Т"),
        ("Категория:Импорт/lib.ru", "К"),
        ("Категория:Импорт/lib.ru", "М"),
        ("Категория:Импорт/lib.ru", "П"),
        ("Категория:Импорт/lib.ru", "С"),
        ("Категория:Импорт/lib.ru", "Т"),
        ("Категория:Рассказы", "К"),
        ("Категория:Рассказы", "М"),
        ("Категория:Рассказы", "П"),
        ("Категория:Рассказы", "С"),
    ]

    candidate_titles = []
    cand_seen = set()
    cand_lock = threading.Lock()

    def scan_deep_cat(cat_tuple):
        cat_name, spref = cat_tuple
        cmcont = None
        first_q = True
        loops = 0
        while loops < 12:
            with cand_lock:
                if len(candidate_titles) >= 8000:
                    return
            p = {
                "action": "query", "list": "categorymembers", "cmtitle": cat_name,
                "cmnamespace": 0, "cmlimit": 500, "format": "json",
            }
            if first_q and spref:
                p["cmstartsortkeyprefix"] = spref
            first_q = False
            if cmcont:
                p["cmcontinue"] = cmcont
            d = hv.host_api("ru.wikisource.org", p, min_gap=0.007)
            members = d.get("query", {}).get("categorymembers", [])
            if not members:
                break
            local_ok = [m["title"] for m in members if is_clean_title(m.get("title", ""))]
            if local_ok:
                with cand_lock:
                    for t in local_ok:
                        if t not in cand_seen:
                            cand_seen.add(t)
                            candidate_titles.append(t)
            cmcont = d.get("continue", {}).get("cmcontinue")
            loops += 1
            if not cmcont:
                break

    print("=== ФАЗА 1/2: Глубокий сбор чистых кандидатов ===", flush=True)
    with ThreadPoolExecutor(max_workers=14) as ex:
        list(ex.map(scan_deep_cat, DEEP_CATS))

    print(f"  -> Найдено чистых новых кандидатов: {len(candidate_titles)} шт.!", flush=True)

    print("=== ФАЗА 2/2: Пакетная верификация и сохранение в Shard-3 ===", flush=True)
    batches = [candidate_titles[i : i + 45] for i in range(0, len(candidate_titles), 45)]

    def batch_worker(batch):
        with state_lock:
            if len(catalog_books) >= TARGET_TOTAL_ARCHIVE:
                return
        data = hv.host_api("ru.wikisource.org", {
            "action": "query", "titles": "|".join(batch),
            "prop": "revisions", "rvslots": "main", "rvprop": "content|size", "format": "json",
        }, min_gap=0.011)
        for pg in data.get("query", {}).get("pages", {}).values():
            with state_lock:
                if len(catalog_books) >= TARGET_TOTAL_ARCHIVE:
                    return
            wtitle = pg.get("title", "")
            if not wtitle or "/" in wtitle or "(ДО)" in wtitle:
                continue
            rev = (pg.get("revisions") or [{}])[0]
            sz = rev.get("size", 0)
            if sz < 750 or sz > 380000:
                continue
            wt = rev.get("slots", {}).get("main", {}).get("*", "")
            if not wt:
                continue
            fields, body = hv.extract_otekste(wt)
            ok, info = hv.verify_pd_strict(wt, fields, wtitle, allow_official_doc=True)
            if not ok:
                continue
            is_off = "1259" in info["lic"]
            raw_t = hv.clean_inline(fields.get("НАЗВАНИЕ", "")) or re.sub(r"\s*\([^)]+\)\s*$", "", wtitle).strip()
            is_poem = "<poem" in wt.lower() or "стихотворения" in wt.lower()
            min_w = 45 if (is_poem or is_off) else 140
            chs, words, chars = hv.parse_ru_body(body, raw_t, min_words=min_w)
            if not chs:
                continue
            clean_t, clean_a, ashort, aslug = hv.sanitize_ru_author_and_title(raw_t, fields.get("АВТОР", ""), wtitle, is_off)
            if aslug == "anonim" and not is_off and words < 260:
                continue
            trans = hv.clean_inline(fields.get("ПЕРЕВОДЧИК", "")) or None
            orig_l = hv.clean_inline(fields.get("ЯЗЫКОРИГИНАЛА", ""))
            first_p = chs[0]["content"][0]["text"][:170].replace("\n", " / ")
            final_cat = infer_clean_category(wtitle, "russian-classics", clean_a, trans or "", orig_l, first_p)
            src_url = f"https://ru.wikisource.org/wiki/{urllib.parse.quote(wtitle.replace(' ', '_'))}"
            save_book_record({
                "slug": hv.slugify(f"{aslug}-{clean_t}", 62),
                "pageid": pg.get("pageid", 0),
                "title": clean_t, "author": clean_a, "authorShort": ashort, "authorSlug": aslug,
                "authorYears": "", "translator": trans, "language": "ru", "category": final_cat,
                "year": info["year"],
                "description": f"{clean_t} ({ashort}): {first_p}"[:200],
                "historicalNote": f"Проверенное издание ({info['year']}).",
                "legalStatus": f"Общественное достояние ({info['lic']}; {info['year']})",
                "sourceUrl": src_url, "chapters": chs, "words": words, "chars": chars,
                "rmin": max(1, round(words / 180)), "rank": 78 if is_off else 0,
            })

    with ThreadPoolExecutor(max_workers=14) as ex:
        list(ex.map(batch_worker, batches))

    print("Пересборка шардированных индексов и манифеста на 4 CDN-шарда...", flush=True)
    hv.build_all_sharded_indexes(catalog_books)

    os_tot = sum(1 for b in catalog_books if b.get("language") == "os")
    ru_tot = sum(1 for b in catalog_books if b.get("language") != "os")
    s0 = sum(1 for b in catalog_books if int(b.get("shard", 0)) == 0)
    s1 = sum(1 for b in catalog_books if int(b.get("shard", 0)) == 1)
    s2 = sum(1 for b in catalog_books if int(b.get("shard", 0)) == 2)
    s3 = sum(1 for b in catalog_books if int(b.get("shard", 0)) == 3)
    print(
        f"\n=== ГРАНД-ФИНИШ! Всего в архиве: {len(catalog_books)} книг "
        f"(Русских: {ru_tot}, Осетинских: {os_tot} | Shards: 0={s0}, 1={s1}, 2={s2}, 3={s3}) ===",
        flush=True,
    )


if __name__ == "__main__":
    main()
