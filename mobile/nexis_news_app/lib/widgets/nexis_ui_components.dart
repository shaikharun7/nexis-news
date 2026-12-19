import 'dart:ui';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/article.dart';
import '../theme/nexis_theme.dart';

/// Formats a concise relative duration label (e.g. "2h ago", "10m ago").
String formatRelativeTime(DateTime dt, {DateTime? now}) {
  final reference = (now ?? DateTime.now()).toUtc();
  final target = dt.toUtc();
  final diff = reference.difference(target);
  if (diff.isNegative || diff.inMinutes < 1) return 'just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  return '${target.day.toString().padLeft(2, '0')}/${target.month.toString().padLeft(2, '0')}';
}

/// Triggers native share sheet with canonical publisher attribution.
Future<void> shareNexisStory(NexisArticle article) async {
  final text =
      '${article.title}\n\nSource: ${article.sourceName}\n${article.sourceUrl}\n\nShared via Nexis News';
  await SharePlus.instance.share(
    ShareParams(
      title: article.title,
      subject: article.title,
      text: text,
    ),
  );
}

/// Opens canonical publisher URL externally.
Future<bool> openCanonicalSource(String url) async {
  final uri = Uri.tryParse(url);
  if (uri == null || !uri.hasScheme) return false;
  return launchUrl(uri, mode: LaunchMode.externalApplication);
}

/// Ambient luminous mesh backdrop so frosted glass panels refract subtle light.
class NexisAmbientCanvas extends StatelessWidget {
  const NexisAmbientCanvas({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ColoredBox(
      color: c.background,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Positioned(
            top: -90,
            left: -70,
            child: IgnorePointer(
              child: Container(
                width: 260,
                height: 260,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      c.electricCyan.withValues(alpha: isDark ? 0.22 : 0.14),
                      c.electricCyan.withValues(alpha: 0),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            top: 220,
            right: -90,
            child: IgnorePointer(
              child: Container(
                width: 250,
                height: 250,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      c.indiaAmber.withValues(alpha: isDark ? 0.16 : 0.12),
                      c.indiaAmber.withValues(alpha: 0),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            bottom: -60,
            left: 30,
            child: IgnorePointer(
              child: Container(
                width: 240,
                height: 240,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      c.neonBlue.withValues(alpha: isDark ? 0.18 : 0.1),
                      c.neonBlue.withValues(alpha: 0),
                    ],
                  ),
                ),
              ),
            ),
          ),
          child,
        ],
      ),
    );
  }
}

/// Core Hybrid Glassmorphic-Skeuomorphic Surface Container.
/// Combines gaussian BackdropFilter frosting + 1px specular border + tactile bevel shadows.
class SkeuoGlassContainer extends StatelessWidget {
  const SkeuoGlassContainer({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.borderRadius = 20,
    this.accentGlow,
    this.debossed = false,
    this.blurSigma = 16,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double borderRadius;
  final Color? accentGlow;
  final bool debossed;
  final double blurSigma;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final borderColor = accentGlow != null
        ? accentGlow!.withValues(alpha: 0.55)
        : c.frostedBorder;

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: debossed
            ? [
                BoxShadow(
                  color: c.bevelHighlight.withValues(alpha: 0.35),
                  offset: const Offset(0, 1),
                  blurRadius: 1,
                ),
              ]
            : [
                BoxShadow(
                  color: c.bevelHighlight.withValues(alpha: 0.28),
                  offset: const Offset(-1, -1),
                  blurRadius: 2,
                ),
                BoxShadow(
                  color: c.dropShadow,
                  offset: const Offset(0, 8),
                  blurRadius: 18,
                  spreadRadius: -4,
                ),
                if (accentGlow != null)
                  BoxShadow(
                    color: accentGlow!.withValues(alpha: 0.18),
                    blurRadius: 20,
                    spreadRadius: -2,
                  ),
              ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
          child: Container(
            padding: padding,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(borderRadius),
              border: Border.all(color: borderColor, width: 1),
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: debossed
                    ? [
                        c.debossedFill,
                        c.surface,
                      ]
                    : [
                        c.glassSheenTop,
                        c.surface,
                        c.glassSheenBottom,
                      ],
              ),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// Skeuomorphic tactile pill button with top specular highlight, drop shadow, and glowing ring.
class SkeuoPillButton extends StatefulWidget {
  const SkeuoPillButton({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.icon,
    this.activeColor,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final IconData? icon;
  final Color? activeColor;

  @override
  State<SkeuoPillButton> createState() => _SkeuoPillButtonState();
}

class _SkeuoPillButtonState extends State<SkeuoPillButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final ring = widget.activeColor ?? c.electricCyan;
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapCancel: () => setState(() => _pressed = false),
      onTapUp: (_) => setState(() => _pressed = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.94 : 1.0,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOut,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: widget.selected ? ring : c.frostedBorder,
              width: widget.selected ? 1.3 : 1.0,
            ),
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: widget.selected
                  ? [
                      ring.withValues(alpha: 0.28),
                      ring.withValues(alpha: 0.10),
                    ]
                  : [
                      c.glassSheenTop,
                      c.surfaceElevated,
                    ],
            ),
            boxShadow: [
              BoxShadow(
                color: c.bevelHighlight.withValues(alpha: 0.35),
                offset: const Offset(0, -1),
                blurRadius: 1,
              ),
              BoxShadow(
                color: widget.selected
                    ? ring.withValues(alpha: 0.25)
                    : c.dropShadow.withValues(alpha: 0.45),
                offset: const Offset(0, 3),
                blurRadius: widget.selected ? 10 : 6,
              ),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (widget.icon != null) ...[
                Icon(
                  widget.icon,
                  size: 14,
                  color: widget.selected ? ring : c.textMuted,
                ),
                const SizedBox(width: 5),
              ],
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.2,
                    fontWeight:
                        widget.selected ? FontWeight.w700 : FontWeight.w600,
                    color: widget.selected ? ring : c.textPrimary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Debossed tactile action icon button (Bookmark, Share, Navigation).
class SkeuoTactileIconButton extends StatefulWidget {
  const SkeuoTactileIconButton({
    super.key,
    required this.icon,
    required this.onTap,
    required this.tooltip,
    this.color,
    this.size = 17,
    this.active = false,
    this.boxSize = 32,
  });

  final IconData icon;
  final VoidCallback onTap;
  final String tooltip;
  final Color? color;
  final double size;
  final bool active;
  final double boxSize;

  @override
  State<SkeuoTactileIconButton> createState() => _SkeuoTactileIconButtonState();
}

class _SkeuoTactileIconButtonState extends State<SkeuoTactileIconButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final activeColor = widget.color ?? c.electricCyan;
    return Tooltip(
      message: widget.tooltip,
      child: Semantics(
        button: true,
        label: widget.tooltip,
        child: GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapCancel: () => setState(() => _pressed = false),
          onTapUp: (_) => setState(() => _pressed = false),
          onTap: widget.onTap,
          child: AnimatedScale(
            scale: _pressed ? 0.90 : 1.0,
            duration: const Duration(milliseconds: 100),
            child: Container(
              width: widget.boxSize,
              height: widget.boxSize,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(10),
                color: c.debossedFill,
                border: Border.all(
                  color: widget.active
                      ? activeColor.withValues(alpha: 0.6)
                      : c.border,
                ),
                boxShadow: [
                  BoxShadow(
                    color: c.bevelHighlight.withValues(alpha: 0.25),
                    offset: const Offset(0, 1),
                    blurRadius: 1,
                  ),
                ],
              ),
              child: Icon(
                widget.icon,
                size: widget.size,
                color: widget.active ? activeColor : (widget.color ?? c.textMuted),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Floating Skeuo-Glass top header bar styled after Aceternity & Craftwork.
class AceternityGlassHeader extends StatelessWidget {
  const AceternityGlassHeader({
    super.key,
    required this.isDark,
    required this.isEdgeMode,
    required this.onToggleTheme,
    required this.onTapSearch,
    this.isGridMode,
    this.onToggleViewMode,
    this.onTapNotifications,
    this.subtitle = 'INDIA-FIRST INTELLIGENCE',
  });

  final bool isDark;
  final bool isEdgeMode;
  final VoidCallback onToggleTheme;
  final VoidCallback onTapSearch;
  final bool? isGridMode;
  final VoidCallback? onToggleViewMode;
  final VoidCallback? onTapNotifications;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(
        12,
        MediaQuery.paddingOf(context).top + 8,
        12,
        4,
      ),
      child: SkeuoGlassContainer(
        borderRadius: 20,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        child: Row(
          children: [
            // Debossed relief crest
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(10),
                gradient: LinearGradient(
                  colors: [c.indiaAmber, c.electricCyan],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                boxShadow: [
                  BoxShadow(
                    color: c.bevelHighlight.withValues(alpha: 0.45),
                    offset: const Offset(-1, -1),
                    blurRadius: 2,
                  ),
                  BoxShadow(
                    color: c.electricCyan.withValues(alpha: 0.28),
                    offset: const Offset(0, 4),
                    blurRadius: 10,
                  ),
                ],
              ),
              child: const Icon(
                Icons.bolt_rounded,
                color: Colors.white,
                size: 18,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Flexible(
                        child: Text(
                          'NEXIS NEWS',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 13.5,
                            letterSpacing: 0.5,
                            color: c.textPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 5),
                      Flexible(
                        child: CraftworkBadge(
                          label: isEdgeMode ? 'EDGE 24/7' : 'LIVE API',
                          color: isEdgeMode ? c.emeraldPositive : c.indiaAmber,
                          compact: true,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 1),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 9,
                      letterSpacing: 0.6,
                      fontWeight: FontWeight.w700,
                      color: c.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 4),
            SkeuoTactileIconButton(
              tooltip: 'Search Intelligence',
              icon: Icons.search_rounded,
              color: c.textPrimary,
              boxSize: 29,
              size: 16,
              onTap: onTapSearch,
            ),
            if (onTapNotifications != null) ...[
              const SizedBox(width: 4),
              SkeuoTactileIconButton(
                tooltip: 'Multi-source story clusters',
                icon: Icons.notifications_none_rounded,
                color: c.electricCyan,
                boxSize: 29,
                size: 16,
                onTap: onTapNotifications!,
              ),
            ],
            if (onToggleViewMode != null && isGridMode != null) ...[
              const SizedBox(width: 4),
              SmoothLayoutModeSwitch(
                isGrid: isGridMode!,
                onToggle: onToggleViewMode!,
              ),
            ],
            const SizedBox(width: 4),
            SmoothThemeToggle(isDark: isDark, onToggle: onToggleTheme),
          ],
        ),
      ),
    );
  }
}

/// Smooth UI tactile 3D Light/Dark theme switch.
class SmoothThemeToggle extends StatelessWidget {
  const SmoothThemeToggle({
    super.key,
    required this.isDark,
    required this.onToggle,
  });

  final bool isDark;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Semantics(
      button: true,
      label: 'Toggle theme',
      child: Tooltip(
        message: 'Toggle theme',
        child: InkWell(
          key: const Key('header_theme_toggle'),
          borderRadius: BorderRadius.circular(14),
          onTap: onToggle,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 240),
            curve: Curves.easeOutCubic,
            width: 34,
            height: 32,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [c.glassSheenTop, c.surfaceElevated],
              ),
              border: Border.all(color: c.frostedBorder),
              boxShadow: [
                BoxShadow(
                  color: c.dropShadow.withValues(alpha: 0.45),
                  offset: const Offset(0, 3),
                  blurRadius: 6,
                ),
              ],
            ),
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 200),
              child: Icon(
                isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                key: ValueKey<bool>(isDark),
                size: 16,
                color: isDark ? c.indiaAmber : c.neonBlue,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Smooth UI toggle between List view and 2-column Grid view.
class SmoothLayoutModeSwitch extends StatelessWidget {
  const SmoothLayoutModeSwitch({
    super.key,
    required this.isGrid,
    required this.onToggle,
  });

  final bool isGrid;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Tooltip(
      message: isGrid ? 'Switch to List View' : 'Switch to Grid View',
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onToggle,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          width: 34,
          height: 32,
          decoration: BoxDecoration(
            color: c.debossedFill,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: c.border),
          ),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 180),
            child: Icon(
              isGrid ? Icons.view_agenda_outlined : Icons.grid_view_rounded,
              key: ValueKey<bool>(isGrid),
              size: 16,
              color: c.electricCyan,
            ),
          ),
        ),
      ),
    );
  }
}

/// Metallic embossed Craftwork status pill badge.
class CraftworkBadge extends StatelessWidget {
  const CraftworkBadge({
    super.key,
    required this.label,
    required this.color,
    this.icon,
    this.compact = false,
  });

  final String label;
  final Color color;
  final IconData? icon;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 7 : 9,
        vertical: compact ? 2.5 : 4,
      ),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            color.withValues(alpha: 0.22),
            color.withValues(alpha: 0.10),
          ],
        ),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: compact ? 10 : 12, color: color),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: compact ? 10 : 11,
                fontWeight: FontWeight.w700,
                color: color,
                letterSpacing: 0.3,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Spell UI glassmorphic typewriter ticker / headline reveal.
class SpellTypewriterText extends StatefulWidget {
  const SpellTypewriterText({
    super.key,
    required this.text,
    required this.style,
    this.maxLines = 3,
    this.animate = true,
  });

  final String text;
  final TextStyle style;
  final int maxLines;
  final bool animate;

  @override
  State<SpellTypewriterText> createState() => _SpellTypewriterTextState();
}

class _SpellTypewriterTextState extends State<SpellTypewriterText>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    );
    if (widget.animate) {
      _controller.forward();
    } else {
      _controller.value = 1;
    }
  }

  @override
  void didUpdateWidget(covariant SpellTypewriterText oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.text != widget.text) {
      if (widget.animate) {
        _controller
          ..reset()
          ..forward();
      } else {
        _controller.value = 1;
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.animate) {
      return Text(
        widget.text,
        style: widget.style,
        maxLines: widget.maxLines,
        overflow: TextOverflow.ellipsis,
      );
    }
    return AnimatedBuilder(
      animation: _controller,
      builder: (_, __) {
        final total = widget.text.length;
        final visibleCount = (total * _controller.value).round().clamp(0, total);
        final shown = widget.text.substring(0, visibleCount);
        final showCaret = visibleCount < total;
        return Text(
          showCaret ? '$shown|' : shown,
          style: widget.style,
          maxLines: widget.maxLines,
          overflow: TextOverflow.ellipsis,
        );
      },
    );
  }
}

/// Spell UI staggered glowing bullet reveal inside AI Summary cards.
class SpellBulletReveal extends StatefulWidget {
  const SpellBulletReveal({
    super.key,
    required this.index,
    required this.text,
    required this.accentColor,
  });

  final int index;
  final String text;
  final Color accentColor;

  @override
  State<SpellBulletReveal> createState() => _SpellBulletRevealState();
}

class _SpellBulletRevealState extends State<SpellBulletReveal>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<double> _fade;

  @override
  void initState() {
    super.initState();
    final delayMs = (widget.index * 90).clamp(0, 320);
    _ctrl = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: 260 + delayMs),
    );
    _fade = CurvedAnimation(
      parent: _ctrl,
      curve: Interval(delayMs / (260 + delayMs), 1.0, curve: Curves.easeOut),
    );
    _ctrl.forward();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return FadeTransition(
      opacity: _fade,
      child: Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 8,
              height: 8,
              margin: const EdgeInsets.only(top: 6, right: 10),
              decoration: BoxDecoration(
                color: widget.accentColor,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: widget.accentColor.withValues(alpha: 0.65),
                    blurRadius: 6,
                  ),
                ],
              ),
            ),
            Expanded(
              child: Text(
                widget.text,
                style: TextStyle(
                  fontSize: 13.5,
                  height: 1.45,
                  color: c.textPrimary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Interactive 3D perspective tilt + tactile press card (Aceternity + Skeuomorphism).
class AceternityPressCard extends StatefulWidget {
  const AceternityPressCard({
    super.key,
    required this.child,
    required this.onTap,
    this.highlighted = false,
    this.accentColor,
    this.padding = const EdgeInsets.all(14),
  });

  final Widget child;
  final VoidCallback onTap;
  final bool highlighted;
  final Color? accentColor;
  final EdgeInsetsGeometry padding;

  @override
  State<AceternityPressCard> createState() => _AceternityPressCardState();
}

class _AceternityPressCardState extends State<AceternityPressCard> {
  bool _pressed = false;
  Offset _tilt = Offset.zero;

  void _updateTilt(Offset localPos, Size size) {
    if (size.width <= 0 || size.height <= 0) return;
    final dx = ((localPos.dx / size.width) - 0.5).clamp(-0.5, 0.5);
    final dy = ((localPos.dy / size.height) - 0.5).clamp(-0.5, 0.5);
    setState(() => _tilt = Offset(dx, dy));
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final accent = widget.highlighted ? (widget.accentColor ?? c.electricCyan) : null;
    final matrix = Matrix4.identity()
      ..setEntry(3, 2, 0.0012)
      ..rotateX(-_tilt.dy * 0.07)
      ..rotateY(_tilt.dx * 0.07);

    return GestureDetector(
      onTapDown: (TapDownDetails d) {
        setState(() => _pressed = true);
        final box = context.findRenderObject() as RenderBox?;
        if (box != null) _updateTilt(d.localPosition, box.size);
      },
      onTapCancel: () => setState(() {
        _pressed = false;
        _tilt = Offset.zero;
      }),
      onTapUp: (_) => setState(() {
        _pressed = false;
        _tilt = Offset.zero;
      }),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.982 : 1.0,
        duration: const Duration(milliseconds: 120),
        curve: Curves.easeOut,
        child: Transform(
          alignment: Alignment.center,
          transform: matrix,
          child: SkeuoGlassContainer(
            padding: widget.padding,
            accentGlow: accent,
            child: widget.child,
          ),
        ),
      ),
    );
  }
}

class _DotGridPainter extends CustomPainter {
  const _DotGridPainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    const step = 18.0;
    for (var x = 8.0; x < size.width; x += step) {
      for (var y = 8.0; y < size.height; y += step) {
        canvas.drawCircle(Offset(x, y), 1.0, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotGridPainter oldDelegate) =>
      oldDelegate.color != color;
}

/// 3D Interactive Tilt Spotlight Hero Banner (Aceternity Beam + Spell Typewriter + Skeuo).
class AceternitySpotlightHero extends StatelessWidget {
  const AceternitySpotlightHero({
    super.key,
    required this.article,
    required this.isBookmarked,
    required this.onTap,
    required this.onToggleBookmark,
    required this.onShare,
  });

  final NexisArticle article;
  final bool isBookmarked;
  final VoidCallback onTap;
  final VoidCallback onToggleBookmark;
  final VoidCallback onShare;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final accent = article.isIndiaFirst ? c.indiaAmber : c.electricCyan;

    return AceternityPressCard(
      highlighted: true,
      accentColor: accent,
      padding: EdgeInsets.zero,
      onTap: onTap,
      child: CustomPaint(
        painter: _DotGridPainter(color: c.textMuted.withValues(alpha: 0.14)),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: const Alignment(-0.85, -0.9),
              radius: 1.45,
              colors: [
                accent.withValues(alpha: 0.24),
                c.electricCyan.withValues(alpha: 0.08),
                Colors.transparent,
              ],
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: CraftworkBadge(
                        label: article.isIndiaFirst
                            ? 'INDIA FOCUS'
                            : 'GLOBAL IMPACT ON INDIA',
                        color: accent,
                        icon: Icons.auto_awesome_rounded,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  CraftworkBadge(
                    label: 'Impact ${article.indiaImpactScore}/100',
                    color: c.emeraldPositive,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SpellTypewriterText(
                text: article.title,
                maxLines: 3,
                style: TextStyle(
                  fontSize: 18,
                  height: 1.28,
                  fontWeight: FontWeight.w800,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                article.safeCardExcerpt(maxChars: 140),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 13,
                  height: 1.4,
                  color: c.textMuted,
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: DualTimestampFooter(
                      publishedAt: article.publishedAt,
                      collectedAt: article.collectedAt,
                      publisherName: article.sourceName,
                    ),
                  ),
                  SkeuoTactileIconButton(
                    tooltip: isBookmarked ? 'Remove bookmark' : 'Bookmark',
                    icon: isBookmarked
                        ? Icons.bookmark_rounded
                        : Icons.bookmark_border_rounded,
                    active: isBookmarked,
                    color: isBookmarked ? c.indiaAmber : c.textMuted,
                    onTap: onToggleBookmark,
                  ),
                  const SizedBox(width: 6),
                  SkeuoTactileIconButton(
                    tooltip: 'Share story',
                    icon: Icons.ios_share_rounded,
                    color: c.textMuted,
                    onTap: onShare,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Separate Original Publication Time vs Nexis Collection Time footer.
class DualTimestampFooter extends StatelessWidget {
  const DualTimestampFooter({
    super.key,
    required this.publishedAt,
    required this.collectedAt,
    this.publisherName,
    this.compact = false,
  });

  final DateTime publishedAt;
  final DateTime collectedAt;
  final String? publisherName;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final pubText = formatRelativeTime(publishedAt);
    final colText = formatRelativeTime(collectedAt);
    final line = 'Published $pubText • Collected $colText';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (publisherName != null && !compact) ...[
          Text(
            publisherName!,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: c.electricCyan,
            ),
          ),
          const SizedBox(height: 2),
        ],
        Text(
          line,
          maxLines: compact ? 2 : 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: compact ? 10.5 : 11.2,
            fontWeight: FontWeight.w500,
            color: c.textMuted,
          ),
        ),
      ],
    );
  }
}

/// Craftwork Skeuo-Glass Story Card supporting both List and 2-Column Grid.
class CraftworkStoryCard extends StatelessWidget {
  const CraftworkStoryCard({
    super.key,
    required this.article,
    required this.isBookmarked,
    required this.onTap,
    required this.onToggleBookmark,
    required this.onShare,
    this.compactGrid = false,
    this.showSimilarityBadge = false,
  });

  final NexisArticle article;
  final bool isBookmarked;
  final VoidCallback onTap;
  final VoidCallback onToggleBookmark;
  final VoidCallback onShare;
  final bool compactGrid;
  final bool showSimilarityBadge;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final scopeColor = article.isIndiaFirst ? c.indiaAmber : c.electricCyan;
    final initial = article.sourceName.isNotEmpty
        ? article.sourceName.substring(0, 1).toUpperCase()
        : 'N';

    final similarityPct = article.similarity != null
        ? '${(article.similarity! * 100).clamp(1, 99).round()}% Match'
        : null;

    return AceternityPressCard(
      highlighted: article.indiaImpactScore >= 88,
      accentColor: scopeColor,
      padding: EdgeInsets.all(compactGrid ? 11 : 14),
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // Embossed monogram publisher medallion
              Container(
                width: compactGrid ? 22 : 26,
                height: compactGrid ? 22 : 26,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      scopeColor.withValues(alpha: 0.34),
                      scopeColor.withValues(alpha: 0.12),
                    ],
                  ),
                  border: Border.all(color: scopeColor.withValues(alpha: 0.5)),
                ),
                alignment: Alignment.center,
                child: Text(
                  initial,
                  style: TextStyle(
                    fontSize: compactGrid ? 10 : 11,
                    fontWeight: FontWeight.w800,
                    color: scopeColor,
                  ),
                ),
              ),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  article.sourceName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary,
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Flexible(
                child: CraftworkBadge(
                  label: showSimilarityBadge && similarityPct != null
                      ? similarityPct
                      : article.category,
                  color: showSimilarityBadge && similarityPct != null
                      ? c.emeraldPositive
                      : c.electricCyan,
                  compact: true,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            article.title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: compactGrid ? 13.5 : 15,
              height: 1.3,
              fontWeight: FontWeight.w700,
              color: c.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            article.safeCardExcerpt(maxChars: 140),
            maxLines: compactGrid ? 3 : 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: compactGrid ? 11.5 : 12.5,
              height: 1.38,
              color: c.textMuted,
            ),
          ),
          if (compactGrid) const Spacer() else const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: DualTimestampFooter(
                  publishedAt: article.publishedAt,
                  collectedAt: article.collectedAt,
                  compact: true,
                ),
              ),
              const SizedBox(width: 4),
              SkeuoTactileIconButton(
                tooltip: isBookmarked ? 'Remove bookmark' : 'Bookmark',
                icon: isBookmarked
                    ? Icons.bookmark_rounded
                    : Icons.bookmark_border_rounded,
                active: isBookmarked,
                color: isBookmarked ? c.indiaAmber : c.textMuted,
                boxSize: compactGrid ? 26 : 30,
                size: compactGrid ? 15 : 17,
                onTap: onToggleBookmark,
              ),
              const SizedBox(width: 5),
              SkeuoTactileIconButton(
                tooltip: 'Share story',
                icon: Icons.share_outlined,
                color: c.textMuted,
                boxSize: compactGrid ? 26 : 30,
                size: compactGrid ? 14 : 16,
                onTap: onShare,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Frosted Skeuo-Glass state banner (empty / error recovery).
class NexisStateBanner extends StatelessWidget {
  const NexisStateBanner({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: SkeuoGlassContainer(
          padding: const EdgeInsets.all(22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 36, color: c.electricCyan),
              const SizedBox(height: 10),
              Text(
                title,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: c.textMuted),
              ),
              if (actionLabel != null && onAction != null) ...[
                const SizedBox(height: 14),
                SkeuoPillButton(
                  label: actionLabel!,
                  selected: true,
                  onTap: onAction!,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
