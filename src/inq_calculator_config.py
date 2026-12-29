# -*- coding: utf-8 -*-
import json
import os


DEFAULT_CONFIG = {
    "armor_label": {"enabled": True, "x_offset": 0, "y_offset": 35, "font_size": 18, "label_format": "{penetration}/{value}"},
    "pen_label": {"enabled": False, "x_offset": 0, "y_offset": 0, "font_size": 18, "label_format": "{value}%"},
    "angle_label": {"enabled": False, "x_offset": 0, "y_offset": 0, "font_size": 18, "label_format": "{value}°", "display_threshold": 65},
    "eff_pen_label": {"enabled": False, "x_offset": 0, "y_offset": 0, "font_size": 18, "label_format": "{value}"},
    "kill_label": {"enabled": False, "x_offset": 0, "y_offset": 0, "font_size": 18, "label_format": "† {value}%"},
    "gun_label": {"enabled": False, "x_offset": 0, "y_offset": 0, "font_size": 18, "label_format": "GUN"},
    "armor_first": False,
    "colorblind": False,
    "colors": {"green_chance": "6BF40D", "medium_chance": "FFFF00", "red_chance": "E90000", "colorblind_red": "A970FF"},
    "shadow": {"shadow_color": "000000", "shadow_alpha": 90, "shadow_length": 0, "shadow_blur": 2, "shadow_strength": 2},
}

CONFIG_FOLDER = os.path.join("mods", "configs", "me.inq")
CONFIG_PATH = os.path.join(CONFIG_FOLDER, "inq-calculator.json")
LEGACY_CONFIG_PATHS = [
    os.path.join("mods", "configs", "unicorn.ares", "armor-calculator.json"),
    os.path.join("mods", "configs", "pademinune", "armor-calculator.json"),
]


def create_config():
    if not os.path.exists(CONFIG_FOLDER):
        os.makedirs(CONFIG_FOLDER)
    with open(CONFIG_PATH, "w") as file:
        json.dump(DEFAULT_CONFIG, file, indent=4)


def read_config():
    with open(CONFIG_PATH) as file:
        return json.load(file)


def migrate_config(user_config):
    changed = False
    for section, defaults in DEFAULT_CONFIG.items():
        if isinstance(defaults, dict):
            if section not in user_config or not isinstance(user_config.get(section), dict):
                user_config[section] = defaults.copy()
                changed = True
            else:
                for key, value in defaults.items():
                    if key not in user_config[section]:
                        user_config[section][key] = value
                        changed = True
        elif section not in user_config:
            user_config[section] = defaults
            changed = True

    for section in ("armor_label", "pen_label", "angle_label", "eff_pen_label", "kill_label", "gun_label"):
        wanted = DEFAULT_CONFIG[section]["label_format"]
        if user_config[section].get("label_format") != wanted:
            user_config[section]["label_format"] = wanted
            changed = True

    if user_config.get("colors") != DEFAULT_CONFIG["colors"]:
        user_config["colors"] = DEFAULT_CONFIG["colors"].copy()
        changed = True
    if user_config.get("shadow") != DEFAULT_CONFIG["shadow"]:
        user_config["shadow"] = DEFAULT_CONFIG["shadow"].copy()
        changed = True

    if changed:
        with open(CONFIG_PATH, "w") as file:
            json.dump(user_config, file, indent=4)
    return user_config


def _flat_section(settings, prefix, fallback_section, include_threshold=False):
    old = user_settings.get(fallback_section, DEFAULT_CONFIG[fallback_section])
    data = {
        "enabled": settings.get(prefix + "_enabled", old["enabled"]),
        "x_offset": settings.get(prefix + "_x_offset", old["x_offset"]),
        "y_offset": settings.get(prefix + "_y_offset", old["y_offset"]),
        "font_size": settings.get(prefix + "_font_size", old["font_size"]),
        "label_format": DEFAULT_CONFIG[fallback_section]["label_format"],
    }
    if include_threshold:
        data["display_threshold"] = settings.get(prefix + "_display_threshold", old["display_threshold"])
    return data


def save_flat_config(settings):
    global user_settings
    config = {
        "armor_label": _flat_section(settings, "armor_label", "armor_label"),
        "pen_label": _flat_section(settings, "pen_label", "pen_label"),
        "angle_label": _flat_section(settings, "angle_label", "angle_label", True),
        "eff_pen_label": _flat_section(settings, "eff_pen_label", "eff_pen_label"),
        "kill_label": _flat_section(settings, "kill_label", "kill_label"),
        "gun_label": _flat_section(settings, "gun_label", "gun_label"),
        "armor_first": bool(settings.get("armor_first", user_settings.get("armor_first", False))),
        "colorblind": bool(settings.get("colorblind", user_settings.get("colorblind", False))),
        "colors": DEFAULT_CONFIG["colors"].copy(),
        "shadow": DEFAULT_CONFIG["shadow"].copy(),
    }
    with open(CONFIG_PATH, "w") as file:
        json.dump(config, file, indent=4)
    user_settings = config
    return config


def format_armor_pair(penetration, armor, armor_first, separator='/'):
    first, second = (armor, penetration) if armor_first else (penetration, armor)
    return '%d%s%d' % (first, separator, second)


def get_config():
    return user_settings


if not os.path.isfile(CONFIG_PATH):
    migrated = False
    for legacy_path in LEGACY_CONFIG_PATHS:
        if not os.path.isfile(legacy_path):
            continue
        try:
            if not os.path.exists(CONFIG_FOLDER):
                os.makedirs(CONFIG_FOLDER)
            with open(legacy_path) as src:
                legacy = json.load(src)
            with open(CONFIG_PATH, "w") as dst:
                json.dump(legacy, dst, indent=4)
            migrated = True
            break
        except Exception:
            pass
    if not migrated:
        create_config()

try:
    user_settings = migrate_config(read_config())
except Exception:
    create_config()
    user_settings = read_config()
