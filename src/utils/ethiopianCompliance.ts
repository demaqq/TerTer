// Ethiopian Legal & Regulatory Compliance, Tax (MoR), and ETB Currency Services

// Format currency natively in Ethiopian Birr (Br)
export const formatBirr = (amountETB: number): string => {
  return `Br ${amountETB.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export interface EthiopianTaxBreakdown {
  grossETB: number;
  platformFeePercent: number;
  platformFeeETB: number;
  tier1CommissionPercent: number;
  tier1CommissionETB: number;
  uplinePoolPercent: number;
  uplinePoolETB: number;
  totalAffiliatePoolPercent: number;
  totalAffiliatePoolETB: number;
  sellerBasePercent: number;
  sellerGrossETB: number;
  sellerNetETB: number;
  whtRatePercent: number;
  whtTaxETB: number;
  netPayableToSellerETB: number;
}

export const ETHIOPIAN_LEGAL_FRAMEWORK = {
  tradeCompetitionAct: {
    nameEn: 'Trade Competition and Consumer Protection Proclamation No. 813/2013',
    nameAm: 'የንግድ ውድድርና የሸማቾች ጥበቃ አዋጅ ቁጥር 813/2005',
    complianceSummaryEn: 'Reference information only. The prototype has not been reviewed for legal compliance; obtain qualified local legal advice before launch.',
    complianceSummaryAm: 'ይህ ማጣቀሻ መረጃ ብቻ ነው። የሙከራ ስሪቱ በህግ ባለሙያ አልተገመገመም፤ ከመጀመርዎ በፊት ብቁ የአካባቢ የህግ ምክር ያግኙ።',
  },
  electronicTransactionsAct: {
    nameEn: 'Electronic Transactions Proclamation No. 1205/2020',
    nameAm: 'የኤሌክትሮኒክስ ግብይት አዋጅ ቁጥር 1205/2012',
    complianceSummaryEn: 'The current demo does not connect to a payment provider, escrow service, or electronic-signature provider. These must be evaluated and integrated before launch.',
    complianceSummaryAm: 'የአሁኑ የሙከራ ስሪት ከክፍያ፣ ከኤስክሮው ወይም ከኤሌክትሮኒክ ፊርማ አገልግሎት ጋር አልተገናኘም። ከመጀመርዎ በፊት እነዚህን መገምገምና ማዋሃድ ያስፈልጋል።',
  },
  morTaxCompliance: {
    nameEn: 'Ministry of Revenues (MoR) Income Tax Proclamation No. 979/2016 & VAT Proclamation No. 1341/2024',
    nameAm: 'የገቢዎች ሚኒስቴር የገቢ ግብር አዋጅ ቁጥር 979/2008 እና የተጨማሪ እሴት ታክስ አዋጅ ቁጥር 1341/2016',
    complianceSummaryEn: 'The application does not validate TINs or calculate, withhold, or remit taxes. Tax treatment depends on the seller and transaction; seek qualified local tax advice.',
    complianceSummaryAm: 'መተግበሪያው TIN አያረጋግጥም፣ ታክስ አያሰላም ወይም አይቀንስም። የታክስ አያያዝ በሻጩና በግብይቱ ላይ ይመረኮዛል፤ ብቁ የአካባቢ የታክስ ምክር ያግኙ።',
  },
  nbePaymentDirectives: {
    nameEn: 'National Bank of Ethiopia Payment System Directive (ONPS/01/2020)',
    nameAm: 'የኢትዮጵያ ብሔራዊ ባንክ የክፍያ ስርዓት መመሪያ (ONPS/01/2020)',
    complianceSummaryEn: 'Payment gateway names in the prototype are examples only. No local bank, wallet, or payment-provider integration is active.',
    complianceSummaryAm: 'በሙከራ ስሪቱ የሚታዩ የክፍያ መንገዶች ምሳሌዎች ብቻ ናቸው። ከባንክ፣ ከቦርሳ ወይም ከክፍያ አቅራቢ ጋር የተገናኘ አገልግሎት የለም።',
  },
  faydaNationalId: {
    nameEn: 'National Identity Proclamation No. 1284/2023 (Fayda Digital ID)',
    nameAm: 'የብሔራዊ መታወቂያ አዋጅ ቁጥር 1284/2015 (የፋይዳ ዲጂታል መታወቂያ)',
    complianceSummaryEn: 'Identity fields are demonstration inputs only. No identity-provider verification or production KYC process is connected.',
    complianceSummaryAm: 'የማንነት መስኮች ለሙከራ ብቻ ናቸው። ከመታወቂያ አቅራቢ ጋር ማረጋገጫ ወይም የምርት KYC ሂደት አልተገናኘም።',
  }
};
