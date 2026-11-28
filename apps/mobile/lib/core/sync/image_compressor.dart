import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_image_compress/flutter_image_compress.dart';

import '../config/app_config.dart';

class CompressedImageResult {
  const CompressedImageResult({
    required this.bytes,
    required this.contentType,
  });

  final Uint8List bytes;
  final String contentType;
}

abstract class ImageCompressor {
  Future<CompressedImageResult> compressPodPhoto(
    String filePath, {
    int maxBytes = AppConfig.maxPodCompressedBytes,
  });
}

/// Compresses local POD photos on-device to WebP <= 250KB before direct S3/R2 Presigned PUT upload.
class FlutterPodImageCompressor implements ImageCompressor {
  const FlutterPodImageCompressor();

  @override
  Future<CompressedImageResult> compressPodPhoto(
    String filePath, {
    int maxBytes = AppConfig.maxPodCompressedBytes,
  }) async {
    final qualities = [75, 60, 45, 30, 20];
    Uint8List? lastBytes;

    for (final quality in qualities) {
      final compressed = await FlutterImageCompress.compressWithFile(
        filePath,
        minWidth: 1280,
        minHeight: 1280,
        quality: quality,
        format: CompressFormat.webp,
      );
      if (compressed != null) {
        lastBytes = compressed;
        if (compressed.length <= maxBytes) {
          return CompressedImageResult(
            bytes: compressed,
            contentType: 'image/webp',
          );
        }
      }
    }

    if (lastBytes != null && lastBytes.length <= maxBytes) {
      return CompressedImageResult(
        bytes: lastBytes,
        contentType: 'image/webp',
      );
    }

    // Fallback check: if raw file itself is already small enough
    final rawFile = File(filePath);
    if (await rawFile.exists()) {
      final rawBytes = await rawFile.readAsBytes();
      if (rawBytes.length <= maxBytes) {
        return CompressedImageResult(
          bytes: rawBytes,
          contentType: 'image/jpeg',
        );
      }
    }

    throw StateError(
      'Unable to compress POD image below ${maxBytes ~/ 1024}KB',
    );
  }
}
