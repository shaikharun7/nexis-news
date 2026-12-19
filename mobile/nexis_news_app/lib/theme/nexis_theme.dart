// ignore: deprecated_member_use
import 'package:flutter/material.dart';

/// Hybrid Glassmorphic + Skeuomorphic semantic color & depth system.
@immutable
class NexisColors extends ThemeExtension<NexisColors> {
  const NexisColors({
    required this.background,
    required this.surface,
    required this.surfaceElevated,
    required this.debossedFill,
    required this.border,
    required this.frostedBorder,
    required this.bevelHighlight,
    required this.dropShadow,
    required this.textPrimary,
    required this.textMuted,
    required this.neonBlue,
    required this.electricCyan,
    required this.emeraldPositive,
    required this.indiaAmber,
    required this.glassFill,
    required this.glassSheenTop,
    required this.glassSheenBottom,
  });

  final Color background;
  final Color surface;
  final Color surfaceElevated;
  final Color debossedFill;
  final Color border;
  final Color frostedBorder;
  final Color bevelHighlight;
  final Color dropShadow;
  final Color textPrimary;
  final Color textMuted;
  final Color neonBlue;
  final Color electricCyan;
  final Color emeraldPositive;
  final Color indiaAmber;
  final Color glassFill;
  final Color glassSheenTop;
  final Color glassSheenBottom;

  static const NexisColors dark = NexisColors(
    background: Color(0xFF070A10),
    surface: Color(0xCC111726),
    surfaceElevated: Color(0xFF141B2B),
    debossedFill: Color(0xFF05070C),
    border: Color(0xFF1F2A3F),
    frostedBorder: Color(0x1FFFFFFF), // rgba(255, 255, 255, 0.12)
    bevelHighlight: Color(0x22FFFFFF),
    dropShadow: Color(0x99000000),
    textPrimary: Color(0xFFF8FAFC),
    textMuted: Color(0xFF94A3B8),
    neonBlue: Color(0xFF3B82F6),
    electricCyan: Color(0xFF06B6D4),
    emeraldPositive: Color(0xFF10B981),
    indiaAmber: Color(0xFFF59E0B),
    glassFill: Color(0xB80B101B),
    glassSheenTop: Color(0x1CFFFFFF),
    glassSheenBottom: Color(0x0A0B101B),
  );

  static const NexisColors light = NexisColors(
    background: Color(0xFFF1F5F9),
    surface: Color(0xDBFFFFFF),
    surfaceElevated: Color(0xFFE6ECF4),
    debossedFill: Color(0xFFE2E8F0),
    border: Color(0xFFD2DCE8),
    frostedBorder: Color(0xCCFFFFFF),
    bevelHighlight: Color(0xFFFFFFFF),
    dropShadow: Color(0x260F172A),
    textPrimary: Color(0xFF0F172A),
    textMuted: Color(0xFF475569),
    neonBlue: Color(0xFF2563EB),
    electricCyan: Color(0xFF0891B2),
    emeraldPositive: Color(0xFF059669),
    indiaAmber: Color(0xFFD97706),
    glassFill: Color(0xD6FFFFFF),
    glassSheenTop: Color(0xEEFFFFFF),
    glassSheenBottom: Color(0x99E2E8F0),
  );

  static NexisColors of(BuildContext context) {
    return Theme.of(context).extension<NexisColors>() ??
        (Theme.of(context).brightness == Brightness.dark ? dark : light);
  }

  @override
  NexisColors copyWith({
    Color? background,
    Color? surface,
    Color? surfaceElevated,
    Color? debossedFill,
    Color? border,
    Color? frostedBorder,
    Color? bevelHighlight,
    Color? dropShadow,
    Color? textPrimary,
    Color? textMuted,
    Color? neonBlue,
    Color? electricCyan,
    Color? emeraldPositive,
    Color? indiaAmber,
    Color? glassFill,
    Color? glassSheenTop,
    Color? glassSheenBottom,
  }) {
    return NexisColors(
      background: background ?? this.background,
      surface: surface ?? this.surface,
      surfaceElevated: surfaceElevated ?? this.surfaceElevated,
      debossedFill: debossedFill ?? this.debossedFill,
      border: border ?? this.border,
      frostedBorder: frostedBorder ?? this.frostedBorder,
      bevelHighlight: bevelHighlight ?? this.bevelHighlight,
      dropShadow: dropShadow ?? this.dropShadow,
      textPrimary: textPrimary ?? this.textPrimary,
      textMuted: textMuted ?? this.textMuted,
      neonBlue: neonBlue ?? this.neonBlue,
      electricCyan: electricCyan ?? this.electricCyan,
      emeraldPositive: emeraldPositive ?? this.emeraldPositive,
      indiaAmber: indiaAmber ?? this.indiaAmber,
      glassFill: glassFill ?? this.glassFill,
      glassSheenTop: glassSheenTop ?? this.glassSheenTop,
      glassSheenBottom: glassSheenBottom ?? this.glassSheenBottom,
    );
  }

  @override
  NexisColors lerp(ThemeExtension<NexisColors>? other, double t) {
    if (other is! NexisColors) return this;
    return NexisColors(
      background: Color.lerp(background, other.background, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceElevated: Color.lerp(surfaceElevated, other.surfaceElevated, t)!,
      debossedFill: Color.lerp(debossedFill, other.debossedFill, t)!,
      border: Color.lerp(border, other.border, t)!,
      frostedBorder: Color.lerp(frostedBorder, other.frostedBorder, t)!,
      bevelHighlight: Color.lerp(bevelHighlight, other.bevelHighlight, t)!,
      dropShadow: Color.lerp(dropShadow, other.dropShadow, t)!,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      neonBlue: Color.lerp(neonBlue, other.neonBlue, t)!,
      electricCyan: Color.lerp(electricCyan, other.electricCyan, t)!,
      emeraldPositive: Color.lerp(emeraldPositive, other.emeraldPositive, t)!,
      indiaAmber: Color.lerp(indiaAmber, other.indiaAmber, t)!,
      glassFill: Color.lerp(glassFill, other.glassFill, t)!,
      glassSheenTop: Color.lerp(glassSheenTop, other.glassSheenTop, t)!,
      glassSheenBottom: Color.lerp(glassSheenBottom, other.glassSheenBottom, t)!,
    );
  }
}

class NexisTheme {
  static ThemeData dark() {
    const c = NexisColors.dark;
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: c.background,
      colorScheme: ColorScheme.dark(
        primary: c.electricCyan,
        onPrimary: const Color(0xFF031922),
        secondary: c.indiaAmber,
        onSecondary: const Color(0xFF1F1300),
        tertiary: c.emeraldPositive,
        surface: c.surfaceElevated,
        onSurface: c.textPrimary,
        outline: c.border,
      ),
      cardTheme: CardThemeData(
        color: c.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: c.frostedBorder),
        ),
      ),
      dividerColor: c.border,
      extensions: const <ThemeExtension<dynamic>>[NexisColors.dark],
    );
  }

  static ThemeData light() {
    const c = NexisColors.light;
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: c.background,
      colorScheme: ColorScheme.light(
        primary: c.electricCyan,
        onPrimary: Colors.white,
        secondary: c.indiaAmber,
        onSecondary: Colors.white,
        tertiary: c.emeraldPositive,
        surface: c.surfaceElevated,
        onSurface: c.textPrimary,
        outline: c.border,
      ),
      cardTheme: CardThemeData(
        color: c.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: c.frostedBorder),
        ),
      ),
      dividerColor: c.border,
      extensions: const <ThemeExtension<dynamic>>[NexisColors.light],
    );
  }
}
