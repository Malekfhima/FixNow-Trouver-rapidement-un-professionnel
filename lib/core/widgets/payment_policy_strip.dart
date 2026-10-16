import 'package:flutter/material.dart';
import 'package:fixnow/core/theme/app_theme.dart';

/// Rappel global : aucun règlement n'est collecté par carte dans FixNow.
class PaymentPolicyStrip extends StatelessWidget {
  const PaymentPolicyStrip({super.key});

  @override
  Widget build(BuildContext context) => Material(
        color: AppColors.primaryDark,
        child: SafeArea(
          bottom: false,
          child: SizedBox(
            height: 32,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.verified_user_outlined,
                      size: 14, color: Colors.white),
                  const SizedBox(width: AppSpacing.xs),
                  Flexible(
                    child: Text(
                      'Pas de paiement par carte en ligne • Règlement à l’artisan '
                      'après devis accepté et travaux terminés',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: AppTextStyles.caption.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}
