package com.orchestrix.user_service.domain.repository;

import com.orchestrix.user_service.domain.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    // This allows us to look up a user profile using the JWT Subject ID
    @EntityGraph(attributePaths = {"addresses"})
    Optional<User> findByAuthId(String authId);

    // Batch lookup for the engagement service orchestration layer.
    // @EntityGraph forces a LEFT JOIN FETCH on addresses, eliminating the N+1 problem.
    // @Query with JPQL gives Hibernate a fully-typed collection binding.
    @EntityGraph(attributePaths = {"addresses"})
    @Query("SELECT u FROM User u WHERE u.authId IN :authIds")
    List<User> findAllByAuthIdIn(@Param("authIds") List<String> authIds);
}