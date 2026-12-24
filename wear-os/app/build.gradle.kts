plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "fr.danslalucarne.wear"
    compileSdk = 35

    defaultConfig {
        applicationId = "fr.danslalucarne.wear"
        minSdk = 30
        targetSdk = 34
        versionCode = 66
        versionName = "6.4.2"

        // URL publique de l'API Web Apps Script (identique à config.js).
        // Aucun CODE_ACCES n'est jamais compilé dans l'APK ni stocké sur GitHub.
        buildConfigField(
            "String",
            "API_URL",
            "\"https://script.google.com/macros/s/AKfycbwyCQ0F-vurw246cuPaXrNvzP4nIXbaTgiDy6NseaSz5LS8NDbeCrGcYpbAxJ0-fjrPbQ/exec\""
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")

    // Compose for Wear OS
    implementation(platform("androidx.compose:compose-bom:2024.11.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.wear.compose:compose-material:1.4.0")
    implementation("androidx.wear.compose:compose-foundation:1.4.0")

    // Coroutines & HTTP
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")

    // Tests unitaires (parseur vocal FR)
    testImplementation("junit:junit:4.13.2")
}
