@isTest
private class CustomerVisionControllerTest {
  private static final Integer BULK_COUNT = 251;

  @isTest
  static void searchAccounts_matchingName_returnsOnlyMatches() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'Zephyr Coral', 'Zephyr Reef', 'Unrelated' },
      reader.Id
    );

    CustomerVisionController.AccountSearchResult result;
    System.runAs(reader) {
      result = CustomerVisionController.searchAccounts('  zephyr ');
    }

    Assert.isTrue(result.hasAccess, 'The user can read Accounts');
    Assert.areEqual(
      2,
      result.accounts.size(),
      'Only the matching Accounts are returned'
    );
    Assert.areEqual(
      'Zephyr Coral',
      result.accounts[0].Name,
      'Matches are sorted by name'
    );
  }

  @isTest
  static void searchAccounts_manyMatches_returnsAtMostTwenty() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    List<String> names = new List<String>();
    for (Integer index = 0; index < BULK_COUNT; index++) {
      names.add('Bulk Account ' + index);
    }
    CustomerVisionTestDataFactory.createAccounts(names, reader.Id);

    CustomerVisionController.AccountSearchResult result;
    System.runAs(reader) {
      result = CustomerVisionController.searchAccounts('Bulk Account');
    }

    Assert.areEqual(
      CustomerVisionController.ACCOUNT_SEARCH_LIMIT,
      result.accounts.size(),
      'Results are capped'
    );
  }

  @isTest
  static void searchAccounts_shortOrNullTerm_returnsNothing() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'Zephyr Coral' },
      reader.Id
    );

    System.runAs(reader) {
      Assert.areEqual(
        0,
        CustomerVisionController.searchAccounts('Z').accounts.size(),
        'One character'
      );
      Assert.areEqual(
        0,
        CustomerVisionController.searchAccounts(null).accounts.size(),
        'Null term'
      );
    }
  }

  @isTest
  static void searchAccounts_wildcardAndQuoteCharacters_areTreatedAsText() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'Zephyr Coral', '100% Reef' },
      reader.Id
    );

    System.runAs(reader) {
      Assert.areEqual(
        1,
        CustomerVisionController.searchAccounts('0%').accounts.size(),
        'Literal percent'
      );
      Assert.areEqual(
        0,
        CustomerVisionController.searchAccounts('%%').accounts.size(),
        'No match all'
      );
      Assert.areEqual(
        0,
        CustomerVisionController.searchAccounts('__').accounts.size(),
        'No match any'
      );
      Assert.areEqual(
        0,
        CustomerVisionController.searchAccounts('a\' OR \'').accounts.size(),
        'Quotes'
      );
    }
  }

  @isTest
  static void userWithoutAccess_getsNoAccessResponse() {
    User stranger = CustomerVisionTestDataFactory.createUser('cvnone', false);
    List<Account> accounts = CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'Zephyr Coral' },
      UserInfo.getUserId()
    );

    System.runAs(stranger) {
      CustomerVisionController.AccountSearchResult searchResult = CustomerVisionController.searchAccounts(
        'Zephyr'
      );
      CustomerVisionController.VisionPage page = CustomerVisionController.getVisions(
        accounts[0].Id,
        null,
        null,
        null
      );

      Assert.isFalse(searchResult.hasAccess, 'No Account access');
      Assert.areEqual(
        0,
        searchResult.accounts.size(),
        'No Accounts are returned'
      );
      Assert.isFalse(page.hasAccess, 'No Customer Vision access');
      Assert.areEqual(0, page.records.size(), 'No records are returned');
    }
  }

  @isTest
  static void getVisions_moreThanOnePage_reachesEveryRecordForThatAccountOnly() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    List<Account> accounts = CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'First', 'Second' },
      reader.Id
    );
    CustomerVisionTestDataFactory.createVisions(
      accounts[0].Id,
      reader.Id,
      BULK_COUNT
    );
    CustomerVisionTestDataFactory.createVisions(accounts[1].Id, reader.Id, 1);

    Set<Id> seenIds = new Set<Id>();
    Integer pageCount = 0;
    Test.startTest();
    System.runAs(reader) {
      Datetime lastCreatedDate;
      Id lastRecordId;
      Boolean hasMore = true;
      while (hasMore && pageCount < 10) {
        CustomerVisionController.VisionPage page = CustomerVisionController.getVisions(
          accounts[0].Id,
          null,
          lastCreatedDate,
          lastRecordId
        );
        pageCount++;
        for (Customer_Vision__c vision : page.records) {
          seenIds.add(vision.Id);
          lastCreatedDate = vision.CreatedDate;
          lastRecordId = vision.Id;
        }
        hasMore = page.hasMore;
      }
    }
    Test.stopTest();

    Assert.areEqual(6, pageCount, '251 records take six pages of 50');
    Assert.areEqual(
      BULK_COUNT,
      seenIds.size(),
      'Every record is returned once'
    );
  }

  @isTest
  static void getVisions_differentCreatedDates_returnsNewestFirst() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    Account parentAccount = CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'First' },
      reader.Id
    )[0];
    List<Customer_Vision__c> visions = CustomerVisionTestDataFactory.createVisions(
      parentAccount.Id,
      reader.Id,
      2
    );
    Test.setCreatedDate(visions[0].Id, Datetime.now().addDays(-1));
    Test.setCreatedDate(visions[1].Id, Datetime.now().addDays(-2));

    CustomerVisionController.VisionPage page;
    System.runAs(reader) {
      page = CustomerVisionController.getVisions(
        parentAccount.Id,
        null,
        null,
        null
      );
    }

    Assert.areEqual(
      visions[0].Id,
      page.records[0].Id,
      'Newest record is first'
    );
    Assert.isFalse(page.hasMore, 'There is only one page');
  }

  @isTest
  static void getVisions_searchByNameOrNumber_returnsMatches() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);
    Account parentAccount = CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ 'First' },
      reader.Id
    )[0];
    List<Customer_Vision__c> visions = CustomerVisionTestDataFactory.createVisions(
      parentAccount.Id,
      reader.Id,
      3
    );
    String recordNumber = [
      SELECT Name
      FROM Customer_Vision__c
      WHERE Id = :visions[2].Id
      WITH SYSTEM_MODE
    ]
    .Name;

    System.runAs(reader) {
      CustomerVisionController.VisionPage byName = CustomerVisionController.getVisions(
        parentAccount.Id,
        'Customer 1',
        null,
        null
      );
      CustomerVisionController.VisionPage byNumber = CustomerVisionController.getVisions(
        parentAccount.Id,
        recordNumber,
        null,
        null
      );
      CustomerVisionController.VisionPage noMatch = CustomerVisionController.getVisions(
        parentAccount.Id,
        '%',
        null,
        null
      );

      Assert.areEqual(1, byName.records.size(), 'Name search');
      Assert.areEqual(
        visions[1].Id,
        byName.records[0].Id,
        'Name search finds the right record'
      );
      Assert.areEqual(1, byNumber.records.size(), 'Number search');
      Assert.areEqual(
        visions[2].Id,
        byNumber.records[0].Id,
        'Number search finds the right record'
      );
      Assert.areEqual(
        0,
        noMatch.records.size(),
        'A percent sign is not a wildcard'
      );
    }
  }

  @isTest
  static void getVisions_nullAccount_returnsNothing() {
    User reader = CustomerVisionTestDataFactory.createUser('cvread', true);

    System.runAs(reader) {
      CustomerVisionController.VisionPage page = CustomerVisionController.getVisions(
        null,
        null,
        null,
        null
      );

      Assert.areEqual(0, page.records.size(), 'No Account, no records');
      Assert.isFalse(page.hasMore, 'No further page');
    }
  }
}
