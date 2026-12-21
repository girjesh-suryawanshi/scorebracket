package com.tournamentos.publicportal;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

interface ContactInquiryRepository extends JpaRepository<ContactInquiryEntity, UUID> {
}
