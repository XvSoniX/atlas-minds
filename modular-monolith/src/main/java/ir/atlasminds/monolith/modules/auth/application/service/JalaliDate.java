package ir.atlasminds.monolith.modules.auth.application.service;

import java.time.LocalDate;

public final class JalaliDate {
    private static final int[] BREAKS = {-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
            1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178};
    private JalaliDate() {}

    public static String normalize(String value) {
        if (value == null) return null;
        StringBuilder result = new StringBuilder();
        for (char character : value.trim().toCharArray()) {
            int digit = Character.digit(character, 10);
            result.append(digit >= 0 ? (char) ('0' + digit) : character == '-' ? '/' : character);
        }
        return result.toString();
    }

    public static LocalDate parse(String value) {
        value = normalize(value);
        if (value == null || !value.matches("[0-9]{4}/[0-9]{2}/[0-9]{2}")) throw new IllegalArgumentException("Expected Jalali date yyyy/MM/dd");
        int year = Integer.parseInt(value.substring(0, 4));
        int month = Integer.parseInt(value.substring(5, 7));
        int day = Integer.parseInt(value.substring(8, 10));
        if (year < 1200 || year > 1500 || month < 1 || month > 12) throw new IllegalArgumentException("Invalid Jalali date");
        int previous = BREAKS[0];
        int leapJ = -14;
        int jump = 0;
        for (int index = 1; index < BREAKS.length; index++) {
            int current = BREAKS[index];
            jump = current - previous;
            if (year < current) break;
            leapJ += jump / 33 * 8 + (jump % 33) / 4;
            previous = current;
        }
        int distance = year - previous;
        leapJ += distance / 33 * 8 + (distance % 33 + 3) / 4;
        if (jump % 33 == 4 && jump - distance == 4) leapJ++;
        int gregorianYear = year + 621;
        int leapG = gregorianYear / 4 - (gregorianYear / 100 + 1) * 3 / 4 - 150;
        int march = 20 + leapJ - leapG;
        if (jump - distance < 6) distance = distance - jump + (jump + 4) / 33 * 33;
        int leap = ((distance + 1) % 33 - 1) % 4;
        if (leap == -1) leap = 4;
        int maxDay = month <= 6 ? 31 : month <= 11 ? 30 : leap == 0 ? 30 : 29;
        if (day < 1 || day > maxDay) throw new IllegalArgumentException("Invalid Jalali date");
        return LocalDate.of(gregorianYear, 3, march).plusDays((month - 1L) * 31 - (month / 7) * (month - 7L) + day - 1);
    }
}
