package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.persistence.entity.SupportTicketEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.SupportTicketRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
public class SupportTicketController {
    private final SupportTicketRepository tickets;
    public SupportTicketController(SupportTicketRepository tickets) { this.tickets = tickets; }
    public record Create(@NotBlank @Size(max = 160) String subject, @NotBlank @Size(max = 4000) String message) {}
    public record Reply(@NotBlank @Size(max = 4000) String message) {}
    public record View(UUID id, UUID userId, String subject, String message, String reply, Instant createdAt, Instant repliedAt) {
        static View from(SupportTicketEntity ticket) { return new View(ticket.getId(), ticket.getUserId(), ticket.getSubject(), ticket.getMessage(), ticket.getReply(), ticket.getCreatedAt(), ticket.getRepliedAt()); }
    }

    @GetMapping("/support/tickets")
    public List<View> mine(@AuthenticationPrincipal Jwt jwt) {
        return tickets.findByUserIdOrderByCreatedAtDesc(UUID.fromString(jwt.getSubject())).stream().map(View::from).toList();
    }

    @PostMapping("/support/tickets") @Transactional
    public View create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Create input) {
        var ticket = new SupportTicketEntity();
        ticket.setId(UUID.randomUUID()); ticket.setUserId(UUID.fromString(jwt.getSubject()));
        ticket.setSubject(input.subject().trim()); ticket.setMessage(input.message().trim()); ticket.setCreatedAt(Instant.now());
        return View.from(tickets.save(ticket));
    }

    @GetMapping("/admin/support/tickets")
    public List<View> all() { return tickets.findAllByOrderByCreatedAtDesc().stream().map(View::from).toList(); }

    @PostMapping("/admin/support/tickets/{id}/reply") @Transactional
    public View reply(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Reply input) {
        var ticket = tickets.findLocked(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (ticket.getReply() != null) throw new ResponseStatusException(HttpStatus.CONFLICT);
        ticket.setReply(input.message().trim()); ticket.setRepliedBy(UUID.fromString(jwt.getSubject())); ticket.setRepliedAt(Instant.now());
        return View.from(tickets.save(ticket));
    }
}
