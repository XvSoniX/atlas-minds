package ir.atlasminds.monolith.modules.auth.application.service;

import java.time.LocalDate;
import java.time.Period;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class JalaliDateTest {
    @Test void convertsNewYearAndLeapDays() {
        assertEquals(LocalDate.of(2024, 3, 20), JalaliDate.parse("1403/01/01"));
        assertEquals(LocalDate.of(2024, 3, 20), JalaliDate.parse("۱۴۰۳/۰۱/۰۱"));
        assertEquals(LocalDate.of(2024, 3, 20), JalaliDate.parse("١٤٠٣-٠١-٠١"));
        assertEquals(LocalDate.of(2025, 3, 20), JalaliDate.parse("1403/12/30"));
        assertEquals(LocalDate.of(2025, 3, 21), JalaliDate.parse("1404/01/01"));
        assertThrows(IllegalArgumentException.class, () -> JalaliDate.parse("1402/12/30"));
        assertThrows(IllegalArgumentException.class, () -> JalaliDate.parse("1404/02/32"));
    }

    @Test void calculatesAgeAcrossBirthdayAndLeapDay() {
        LocalDate birthday = JalaliDate.parse("1394/01/01");
        assertEquals(7, Period.between(birthday, LocalDate.of(2023, 3, 20)).getYears());
        assertEquals(8, Period.between(birthday, LocalDate.of(2023, 3, 21)).getYears());
        LocalDate leapDay = JalaliDate.parse("1403/12/30");
        assertEquals(0, Period.between(leapDay, LocalDate.of(2026, 3, 19)).getYears());
        assertEquals(1, Period.between(leapDay, LocalDate.of(2026, 3, 20)).getYears());
    }
}
