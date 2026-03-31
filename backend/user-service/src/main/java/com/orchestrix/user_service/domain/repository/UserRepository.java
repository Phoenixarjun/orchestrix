package com.orchestrix.user_service.domain.repository;

import com.orchestrix.user_service.domain.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    // This allows us to look up a user profile using the JWT Subject ID
    @EntityGraph(attributePaths = {"addresses"})
    Optional<User> findByAuthId(String authId);
}