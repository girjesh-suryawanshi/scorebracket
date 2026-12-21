package com.tournamentos.shared;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Object storage abstraction (local filesystem for dev/test; S3/MinIO adapter replaceable in prod).
 */
public interface FileStorageService {
    void store(String storageKey, byte[] content, String mimeType);

    byte[] load(String storageKey);
}

@org.springframework.stereotype.Service
class LocalFileStorageService implements FileStorageService {

    private final Path rootDir = Path.of("data", "storage");

    @Override
    public void store(String storageKey, byte[] content, String mimeType) {
        try {
            Path target = rootDir.resolve(storageKey).normalize();
            if (!target.startsWith(rootDir.normalize())) {
                throw new IllegalArgumentException("Invalid storage key path");
            }
            Files.createDirectories(target.getParent());
            Files.write(target, content);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store file asset", ex);
        }
    }

    @Override
    public byte[] load(String storageKey) {
        try {
            Path target = rootDir.resolve(storageKey).normalize();
            if (!target.startsWith(rootDir.normalize())) {
                throw new IllegalArgumentException("Invalid storage key path");
            }
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read file asset", ex);
        }
    }
}
