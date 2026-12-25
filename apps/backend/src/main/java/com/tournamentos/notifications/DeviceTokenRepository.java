package com.tournamentos.notifications;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface DeviceTokenRepository extends JpaRepository<DeviceTokenEntity, UUID> {
    Optional<DeviceTokenEntity> findByDeviceToken(String deviceToken);

    List<DeviceTokenEntity> findByUserIdAndActiveTrueOrderByLastSeenAtDesc(UUID userId);
}
