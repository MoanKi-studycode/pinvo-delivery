class AppConfig {
  const AppConfig._();

  /// Override at build/run time via `--dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1`
  /// Defaults to Android emulator host loopback pointing to local Fastify API on port 3001.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3001/api/v1',
  );

  /// Optional Goong/MapTiler vector style URL. Falls back to inline OSM raster style JSON.
  static const String mapStyleUrl = String.fromEnvironment(
    'MAPLIBRE_STYLE_URL',
    defaultValue: '',
  );

  static const String osmFallbackStyleJson = '''
{
  "version": 8,
  "sources": {
    "osm": {
      "type": "raster",
      "tiles": ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      "tileSize": 256,
      "attribution": "© OpenStreetMap contributors"
    }
  },
  "layers": [
    {
      "id": "osm-tiles",
      "type": "raster",
      "source": "osm"
    }
  ]
}
''';

  static String get resolvedMapStyle =>
      mapStyleUrl.trim().isNotEmpty ? mapStyleUrl.trim() : osmFallbackStyleJson;

  /// POD compressed size hard cap (250KB per PRD UC-06).
  static const int maxPodCompressedBytes = 250 * 1024;
}
