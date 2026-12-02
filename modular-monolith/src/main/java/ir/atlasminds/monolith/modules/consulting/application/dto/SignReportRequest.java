package ir.atlasminds.monolith.modules.consulting.application.dto;

public record SignReportRequest(
        String clinicianNotes,
        String editedNarrative
) {
}
