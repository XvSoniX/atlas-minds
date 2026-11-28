package ir.atlasminds.consulting.dto;

public record SignReportRequest(
        String clinicianNotes,
        String editedNarrative
) {
}
