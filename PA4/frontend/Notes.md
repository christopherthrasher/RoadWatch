# Map
- Library: MapLibre GL v6 (the latest version), used through react-map-gl. The base map comes from OpenFreeMap, which is built from OpenStreetMap data and refreshed about weekly. It needs no API key.
- Map types: a layers button at the top-left switches between four types.
  - Default.
  - Satellite: Esri imagery with road and place labels on top.
  - Terrain: shaded hills and a tilted 3D view.
  - 3D Buildings: this one zooms in to street level automatically, because buildings only show up when you're zoomed in close.
- Markers: clickable, amber for pending and teal for verified. The RW-### labels hide when you zoom out far.
- Filters:
  - Location: search for a place, tap "Pick on map", or use "My location".
  - Radius: set with a slider in miles. It's drawn as a dashed circle, and you can drag its centre pin to move it.
  - Confidence: a minimum percentage.
  - Date: a from/to range.
  - The filter button shows how many filters are active.
- Layout by screen size:
  - Desktop: navy sidebar and a details panel beside the map.
  - Tablet: a menu button in the top bar, and the details panel floats over the right side of the map.
  - Phone: details slide up from the bottom. Tapping a marker moves the map so the marker stays visible above that panel.
# Details page and placeholders
- Route: "View details" opens /detections/[id]. Until the new detail API exists, the page loads the full list and picks out the one detection. That's in backend.ts and marked to swap out.
- Missing data: every field the API doesn't return yet shows "Not available yet" on screen. The code marks each one with a TODO(api) comment, 31 in total, so searching for TODO(api) lists everything still to connect. That covers status, road, issue type, source, notes, image, video time, GPS accuracy, model version and the detection box on the image.
- Status: every detection shows as "Pending Review" until the API returns a real status.
- Automatic fill-in: if the backend later sends fields like image_path or model_version, detections.ts already reads them, so they'll appear without UI changes.
# Account and dark mode
- Account menu: fixed name and initials, no "Municipal Workspace" label. It has Settings, Log in, Sign up and Log out, which don't do anything yet (marked TODO(auth)).
- Dark mode: the toggle switches the dark class on the page, which is the same thing next-themes does, so it will just work once you add it. The map changes to a dark style too. The spot to plug in next-themes is marked TODO(theme) in ThemeToggle.tsx.
# Worth knowing
- New packages: maplibre-gl, react-map-gl and lucide-react (for icons).
- Free services: satellite imagery (Esri) and place search (Photon) are free and fine for development. Before production, check Esri's terms of use or switch to a paid provider. Both are marked in the code.

Current temp, coords convert to location

How it works:

Lookup service: it uses OpenStreetMap's free address lookup (Nominatim), which needs no API key. The lookup runs on the Next server, not in the browser, through a new endpoint, GET /api/geocode/reverse?lat=…&lng=…. The details page calls the same code directly.
Caching: each location is looked up once and reused for weeks, since addresses don't move. A first lookup took about 0.7 s and a repeat took 0.01 s. Coordinates are rounded to about 1 m so nearby repeats reuse the cached result.
Rate limit: Nominatim allows 1 request per second and requires an app name with each request. The server spaces out its requests to stay under that.
When there's no address:
While loading, the field shows "Looking up…".
In open desert, it says "No street address here" but still shows the county and state.
If the service is down, it says "Address lookup unavailable". A failed lookup isn't cached, so the next try asks again.
Backend data wins: once the API returns road_name and locality, those are shown instead of the lookup.
Code: the logic is in geocode.ts. The endpoint is in route.ts.
Decision for you: the cleanest long-term setup is for the backend to look up the address once, when a detection is saved, and store it. That's a TODO(api) in the code. It also makes it possible to filter or search by street later.

Before production: set GEOCODER_USER_AGENT to app name plus a contact email or URL, which Nominatim's terms require. Or point NOMINATIM_URL at a self-hosted server or a paid provider.