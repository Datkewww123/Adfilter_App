# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# AdFilter Mobile native VPN, widget, boot receiver & Play Billing bridges
-keep class com.adfiltermobile.vpn.** { *; }
-keep class com.adfiltermobile.billing.** { *; }
-keepclassmembers class * {
    @com.facebook.react.bridge.ReactMethod <methods>;
}

# React Native & Google Play Billing v7+ reflection safety
-keep class com.facebook.react.bridge.** { *; }
-keep class com.android.billingclient.api.** { *; }
-dontwarn com.android.billingclient.api.**
