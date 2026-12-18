package ru.chronograph.quiz;

// Only open the exact citations embedded in the local cards, in the external browser.
final class CollectionSources {
    private CollectionSources() {}

    static boolean allows(String url) {
        switch (url) {
            case "https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Plutarch/Lives/Antony*.html#27":
            case "https://mathshistory.st-andrews.ac.uk/Biographies/Eratosthenes/":
            case "https://www.britishmuseum.org/collection/object/Y_EA24":
            case "https://www.perseus.tufts.edu/hopper/text?doc=Plin.+Ep.+6.16":
            case "https://www.smithsonianmag.com/smart-news/fast-food-joint-pompeii-served-snails-fish-and-wine-new-finds-suggest-180976651/":
            case "https://tavolamediterranea.com/2025/04/27/how-was-the-panis-quadratus-of-pompeii-really-made/":
            case "https://en.wikipedia.org/wiki/Christina,_Queen_of_Sweden":
            case "https://en.wikipedia.org/wiki/Defenestrations_of_Prague":
            case "https://www.nationalgallery.org.uk/paintings/gerard-ter-borch-the-ratification-of-the-treaty-of-munster":
            case "https://en.wikipedia.org/wiki/Leif_Erikson":
            case "https://whc.unesco.org/en/list/1553/":
            case "https://www.vikingeskibsmuseet.dk/en/visit-the-museum/exhibitions/the-five-viking-ships/skuldelev-2":
            case "https://en.wikipedia.org/wiki/Joan_of_England,_Queen_of_Sicily":
            case "https://en.wikipedia.org/wiki/War_of_Saint_Sabas":
            case "https://en.wikipedia.org/wiki/Peter_Bartholomew":
            case "https://en.wikipedia.org/wiki/Armada_Portrait":
            case "https://en.wikipedia.org/wiki/Spanish_Armada":
            case "https://en.wikipedia.org/wiki/Spanish_Armada_in_Ireland":
            case "https://en.wikipedia.org/wiki/Robert_the_Bruce":
            case "https://en.wikipedia.org/wiki/Edinburgh_Castle":
            case "https://en.wikipedia.org/wiki/Stone_of_Scone":
            case "https://en.wikipedia.org/wiki/Wyatt_Earp":
            case "https://en.wikipedia.org/wiki/Tombstone,_Arizona":
            case "https://en.wikipedia.org/wiki/Colt_Single_Action_Army":
            case "https://www.britannica.com/biography/Hatshepsut":
            case "https://en.wikipedia.org/wiki/Thebes,_Egypt":
            case "https://en.wikipedia.org/wiki/Hatshepsut":
            case "https://en.wikipedia.org/wiki/Napoleon":
            case "https://en.wikipedia.org/wiki/Arc_de_Triomphe":
            case "https://www.britannica.com/biography/Tokugawa-Ieyasu":
            case "https://en.wikipedia.org/wiki/Great_Fire_of_Meireki":
            case "https://en.wikipedia.org/wiki/Katana":
            case "https://www.britannica.com/biography/Blackbeard":
            case "https://www.britannica.com/place/Port-Royal-Jamaica":
            case "https://www.qaronline.org/history/ships-journey":
                return true;
            default:
                return false;
        }
    }
}
